import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sidebar, MobileNav } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { StudioView } from "./components/StudioView";
import { LibraryView } from "./components/LibraryView";
import { SettingsView } from "./components/SettingsView";
import { AccountView } from "./components/AccountView";
import { AuthDialog } from "./components/AuthDialog";
import { Widget } from "./components/Widget";
import { Toasts } from "./components/Toasts";
import { Onboarding } from "./components/Onboarding";
import { InstallDialog } from "./components/InstallDialog";
import { VoiceRecorder, decodeToMono16k, playCue, microphoneSupported } from "./lib/audio";
import { WhisperClient, type EngineEvent } from "./lib/stt";
import { loadSettings, persistSettings, resolveTheme } from "./lib/settings";
import { clearNotes, listNotes, removeNote, saveNote } from "./lib/db";
import type { AppSettings, EngineStatus, Note, RecordPhase, ThemeMode, ToastMessage, View } from "./lib/types";
import { downloadDocx, downloadMarkdown, wordCount } from "./lib/export";
import { titleFromText } from "./lib/format";
import { LANGUAGES, modelName } from "./lib/models";
import { copyText, desktopBridge, typeAnywhere } from "./lib/clipboard";
import { addTombstone, addTombstones } from "./lib/tombstones";
import { useCloudSync, type AuthMode } from "./hooks/useCloudSync";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function uid(): string {
  return globalThis.crypto?.randomUUID?.() ?? `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createDraft(settings: AppSettings): Note {
  const now = Date.now();
  return {
    id: uid(),
    title: "",
    text: "",
    createdAt: now,
    updatedAt: now,
    durationSec: 0,
    language: settings.language,
    model: settings.model
  };
}

function loadDraft(settings: AppSettings): Note {
  try {
    const raw = localStorage.getItem("talk2me:draft");
    if (raw) {
      const parsed = JSON.parse(raw) as Note;
      if (parsed && typeof parsed.text === "string" && parsed.id) return parsed;
    }
  } catch {
    /* fall through */
  }
  const blank = createDraft(settings);
  return { ...blank, createdAt: 0, updatedAt: 0 };
}

function readReadyModels(): string[] {
  try {
    return JSON.parse(localStorage.getItem("talk2me:ready-models") ?? "[]") as string[];
  } catch {
    return [];
  }
}

function markModelReady(model: string): void {
  const ready = new Set(readReadyModels());
  ready.add(model);
  localStorage.setItem("talk2me:ready-models", JSON.stringify([...ready]));
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/notallowed|permission|denied/i.test(message)) {
    return "Microphone access is blocked. Allow the mic in your browser settings, then try again.";
  }
  if (/notfound|requested device/i.test(message)) {
    return "No microphone was found. Connect one and try again.";
  }
  if (/fetch|network|locate|download|proxy|status code/i.test(message)) {
    return "The speech model couldn’t load. Connect once to download it — after that, Talk2Me runs offline.";
  }
  if (/memory|allocation|out of memory|oom/i.test(message)) {
    return "This device ran out of memory. Choose the Tiny model in Settings, then try a shorter note.";
  }
  if (/too short|no words|empty/i.test(message)) return message;
  return message || "Something went wrong. Please try again.";
}

function languageLabel(code: string): string {
  return LANGUAGES.find((language) => language.code === code)?.label ?? "Auto-detect";
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [view, setView] = useState<View>(() => {
    const params = new URLSearchParams(window.location.search);
    const initial = params.get("view");
    return initial === "library" || initial === "account" || initial === "settings" ? initial : "studio";
  });
  const [notes, setNotes] = useState<Note[]>([]);
  const [notesLoaded, setNotesLoaded] = useState(false);
  const [draft, setDraft] = useState<Note>(() => loadDraft(loadSettings()));
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [phase, setPhase] = useState<RecordPhase>("idle");
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [engine, setEngine] = useState<EngineStatus>(() => {
    const current = loadSettings().model;
    return readReadyModels().includes(current)
      ? { state: "ready", progress: 100, detail: "Cached and ready for offline use." }
      : { state: "cold", progress: 0, detail: "Download once, then work offline." };
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [savedFlash, setSavedFlash] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => localStorage.getItem("talk2me:onboarded") !== "1");
  const [showInstall, setShowInstall] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(
    () => window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
  const [widgetOpen, setWidgetOpen] = useState(false);
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);

  const recorderRef = useRef<VoiceRecorder | null>(null);
  const whisperRef = useRef<WhisperClient | null>(null);
  const timerRef = useRef<number | null>(null);
  const toastId = useRef(0);
  const savedTimer = useRef<number | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const nativeTyping = Boolean(desktopBridge());
  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  const pushToast = useCallback((title: string, detail?: string, tone: ToastMessage["tone"] = "default") => {
    const id = ++toastId.current;
    setToasts((current) => [...current.slice(-3), { id, title, detail, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const cloud = useCloudSync({
    notes,
    draft,
    notesLoaded,
    setNotes,
    setDraft,
    pushToast
  });

  useEffect(() => {
    document.documentElement.dataset.theme = resolveTheme(settings.theme);
    if (settings.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.dataset.theme = media.matches ? "dark" : "light";
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [settings.theme]);

  useEffect(() => {
    persistSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (engine.state !== "loading" && engine.state !== "transcribing") {
      const ready = readReadyModels().includes(settings.model);
      setEngine((current) =>
        ready
          ? { ...current, state: "ready", progress: 100, detail: "Cached and ready for offline use." }
          : { ...current, state: "cold", progress: 0, detail: "Download once, then work offline." }
      );
    }
  }, [settings.model]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void listNotes()
      .then((loaded) => {
        setNotes(loaded);
        setNotesLoaded(true);
      })
      .catch(() => setNotesLoaded(true));
  }, []);

  useEffect(() => {
    localStorage.setItem("talk2me:draft", JSON.stringify(draft));
  }, [draft]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (view === "studio") url.searchParams.delete("view");
    else url.searchParams.set("view", view);
    url.searchParams.delete("action");
    history.replaceState({}, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view]);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      pushToast("Talk2Me is installed", "Find the icon on your home screen or desktop.", "success");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [pushToast]);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      whisperRef.current?.dispose();
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (savedTimer.current) window.clearTimeout(savedTimer.current);
    };
  }, []);

  const getWhisper = useCallback((): WhisperClient => {
    if (!whisperRef.current) whisperRef.current = new WhisperClient();
    return whisperRef.current;
  }, []);

  const flashSaved = useCallback(() => {
    setSavedFlash(true);
    if (savedTimer.current) window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setSavedFlash(false), 2200);
  }, []);

  const applyEngineEvent = useCallback((event: EngineEvent) => {
    setEngine((current) => ({
      ...current,
      state: event.stage === "transcribing" ? "transcribing" : event.stage === "ready" ? "ready" : "loading",
      progress: event.stage === "transcribing" ? 100 : event.progress,
      detail: event.detail,
      file: event.file,
      error: undefined
    }));
  }, []);

  const appendTranscript = useCallback((text: string) => {
    const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (!clean) throw new Error("We didn’t catch any words. Try speaking a little closer to the mic.");
    setDraft((current) => {
      const joined = current.text.trim() ? `${current.text.trimEnd()} ${clean}` : clean;
      return {
        ...current,
        text: joined,
        title: current.title.trim() ? current.title : titleFromText(joined),
        updatedAt: Date.now()
      };
    });
    return clean;
  }, []);

  const transcribeAudio = useCallback(
    async (audio: Float32Array, durationSec: number) => {
      setPhase("processing");
      setElapsed(durationSec);
      setEngine((current) => ({ ...current, state: "loading", progress: 0, detail: "Opening the on-device engine…", error: undefined }));
      try {
        const text = await getWhisper().transcribe(audio, {
          modelId: settings.model,
          language: settings.language,
          onEvent: applyEngineEvent
        });
        appendTranscript(text);
        setDraft((current) => ({ ...current, durationSec: current.durationSec + durationSec }));
        markModelReady(settings.model);
        setEngine({ state: "ready", progress: 100, detail: "Cached and ready for offline use." });
        setPhase("done");
        flashSaved();
        pushToast("Your words are ready", `${wordCount(text)} words, transcribed on this device.`, "success");
      } catch (error) {
        const message = friendlyError(error);
        setEngine({ state: "error", progress: 0, detail: message, error: message });
        setPhase("error");
        pushToast("Couldn’t finish that note", message, "error");
      }
    },
    [applyEngineEvent, appendTranscript, flashSaved, getWhisper, pushToast, settings.language, settings.model]
  );

  const stopRecording = useCallback(async () => {
    if (!recorderRef.current?.isRecording) return;
    setPhase("processing");
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    playCue("stop", settings.soundCues);
    try {
      const capture = await recorderRef.current.stop();
      setLevel(0);
      if (capture.durationSec < 0.65) {
        setPhase("error");
        setEngine((current) => ({ ...current, error: "That was a little too quick. Hold on, speak, then tap stop." }));
        return;
      }
      setElapsed(capture.durationSec);
      const audio = await decodeToMono16k(capture.blob);
      await transcribeAudio(audio, capture.durationSec);
    } catch (error) {
      const message = friendlyError(error);
      setEngine((current) => ({ ...current, state: "error", error: message, detail: message }));
      setPhase("error");
      pushToast("Recording stopped unexpectedly", message, "error");
    }
  }, [pushToast, settings.soundCues, transcribeAudio]);

  const startRecording = useCallback(async () => {
    if (!microphoneSupported()) {
      setPhase("error");
      setEngine((current) => ({ ...current, error: "This browser can’t access a microphone. Try Chrome, Edge, or Safari over HTTPS." }));
      return;
    }
    setPhase("requesting");
    setEngine((current) => ({ ...current, error: undefined }));
    setElapsed(0);
    setLevel(0);
    const recorder = new VoiceRecorder();
    recorderRef.current = recorder;
    try {
      await recorder.start(setLevel);
      playCue("start", settings.soundCues);
      setPhase("recording");
      const startedAt = performance.now();
      timerRef.current = window.setInterval(() => {
        setElapsed((performance.now() - startedAt) / 1000);
      }, 120);
    } catch (error) {
      setPhase("error");
      setEngine((current) => ({ ...current, error: friendlyError(error) }));
    }
  }, [settings.soundCues]);

  const toggleRecording = useCallback(() => {
    if (phaseRef.current === "recording") {
      void stopRecording();
    } else if (phaseRef.current !== "processing" && phaseRef.current !== "requesting") {
      void startRecording();
    }
  }, [startRecording, stopRecording]);

  const cancelRecording = useCallback(() => {
    if (phaseRef.current !== "recording" && phaseRef.current !== "requesting") return;
    recorderRef.current?.cancel();
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setLevel(0);
    setElapsed(0);
    setPhase("idle");
    pushToast("Recording discarded", "Your audio never left this device.");
  }, [pushToast]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const modifier = event.metaKey || event.ctrlKey;
      if (modifier && event.shiftKey && event.code === "Space") {
        event.preventDefault();
        toggleRecording();
      }
      if (event.key === "Escape") cancelRecording();
      if (modifier && event.key === "Enter") {
        const target = event.target as HTMLElement;
        if (target.closest("textarea, input") || view === "studio") {
          event.preventDefault();
          void saveCurrent();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const prepareEngine = useCallback(async () => {
    if (engine.state === "loading") return;
    setEngine({ state: "loading", progress: 0, detail: `Preparing ${modelName(settings.model)}…` });
    try {
      await getWhisper().warmup(settings.model, applyEngineEvent);
      markModelReady(settings.model);
      setEngine({ state: "ready", progress: 100, detail: "Cached and ready for offline use." });
      pushToast("Offline engine ready", `${modelName(settings.model)} is cached on this device. You can disconnect now.`, "success");
    } catch (error) {
      const message = friendlyError(error);
      setEngine({ state: "error", progress: 0, detail: message, error: message });
      pushToast("The engine couldn’t prepare", message, "error");
    }
  }, [applyEngineEvent, engine.state, getWhisper, pushToast, settings.model]);

  const handleUpload = useCallback(
    async (file: File) => {
      if (phaseRef.current === "recording") await stopRecording();
      setPhase("processing");
      setEngine((current) => ({ ...current, state: "loading", progress: 0, detail: "Decoding your audio…", error: undefined }));
      try {
        const audio = await decodeToMono16k(file);
        const duration = audio.length / 16000;
        await transcribeAudio(audio, duration);
      } catch (error) {
        const message = friendlyError(error);
        setEngine({ state: "error", progress: 0, detail: message, error: message });
        setPhase("error");
        pushToast("That audio couldn’t be read", message, "error");
      }
    },
    [pushToast, stopRecording, transcribeAudio]
  );

  const buildCurrentNote = useCallback((): Note => {
    const text = draft.text.trim();
    return {
      ...draft,
      text,
      title: draft.title.trim() || titleFromText(text),
      updatedAt: Date.now(),
      language: settings.language,
      model: settings.model
    };
  }, [draft, settings.language, settings.model]);

  const saveCurrent = useCallback(async (): Promise<Note | null> => {
    if (!draft.text.trim()) {
      pushToast("Nothing to save yet", "Speak or type a few words first.", "error");
      return null;
    }
    const note = buildCurrentNote();
    try {
      await saveNote(note);
      setDraft(note);
      setNotes((current) => [note, ...current.filter((item) => item.id !== note.id)].sort((a, b) => b.updatedAt - a.updatedAt));
      flashSaved();
      pushToast("Note saved", "It’s safe in your on-device library.", "success");
      return note;
    } catch {
      pushToast("Couldn’t save the note", "Your draft is still here. Try again in a moment.", "error");
      return null;
    }
  }, [buildCurrentNote, draft.text, flashSaved, pushToast]);

  const startNewNote = useCallback(async () => {
    if (draft.text.trim()) {
      const saved = await saveCurrent();
      if (!saved) return;
    }
    setDraft(createDraft(settings));
    setPhase("idle");
    setElapsed(0);
    setLevel(0);
    setView("studio");
    setMobileMenu(false);
  }, [draft.text, saveCurrent, settings]);

  const openNote = useCallback((note: Note) => {
    setDraft({ ...note });
    setPhase("idle");
    setElapsed(note.durationSec);
    setView("studio");
  }, []);

  const deleteNoteById = useCallback(
    async (id: string) => {
      const target = notes.find((note) => note.id === id);
      if (!window.confirm(`Delete “${target?.title || "this note"}”? This can’t be undone.`)) return;
      addTombstone(id);
      await removeNote(id);
      setNotes((current) => current.filter((note) => note.id !== id));
      if (draft.id === id) {
        setDraft(createDraft(settings));
        setPhase("idle");
        setElapsed(0);
      }
      pushToast("Note deleted", undefined, "default");
    },
    [draft.id, notes, pushToast, settings]
  );

  const clearLibrary = useCallback(async () => {
    if (!window.confirm("Delete every saved note on this device? This cannot be undone.")) return;
    addTombstones(notes.map((note) => note.id));
    await clearNotes();
    setNotes([]);
    setDraft(createDraft(settings));
    setPhase("idle");
    setElapsed(0);
    pushToast("Library cleared", "Talk2Me is a blank page again.");
  }, [notes, pushToast, settings]);

  const exportMarkdown = useCallback(
    (note?: Note) => {
      const target = note ?? buildCurrentNote();
      if (!target.text.trim()) {
        pushToast("Nothing to export yet", "Add a few words first.", "error");
        return;
      }
      downloadMarkdown(target);
      pushToast("Markdown downloaded", "Your words are ready to go anywhere.", "success");
    },
    [buildCurrentNote, pushToast]
  );

  const exportDocx = useCallback(
    async (note?: Note) => {
      const target = note ?? buildCurrentNote();
      if (!target.text.trim()) {
        pushToast("Nothing to export yet", "Add a few words first.", "error");
        return;
      }
      try {
        await downloadDocx(target);
        pushToast("Word document downloaded", "Polished and ready to share.", "success");
      } catch {
        pushToast("Couldn’t create the document", "Please try again.", "error");
      }
    },
    [buildCurrentNote, pushToast]
  );

  const copyCurrent = useCallback(async () => {
    try {
      await copyText(draft.text);
      pushToast("Copied to clipboard", "Paste it into any app or field.", "success");
    } catch (error) {
      pushToast("Couldn’t copy", friendlyError(error), "error");
    }
  }, [draft.text, pushToast]);

  const typeCurrent = useCallback(async () => {
    try {
      const result = await typeAnywhere(draft.text);
      if (result === "native") {
        pushToast("Sent to your active app", "Talk2Me typed your words for you.", "success");
      } else if (result === "shared") {
        pushToast("Shared", "Choose where to send your transcript.", "success");
      } else {
        pushToast("Copied — ready to paste", "Press Ctrl/Cmd + V in any field or app.", "success");
      }
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      pushToast("Couldn’t send your words", friendlyError(error), "error");
    }
  }, [draft.text, pushToast]);

  const changeSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  const cycleTheme = useCallback(() => {
    const order: ThemeMode[] = ["light", "dark", "system"];
    const next = order[(order.indexOf(settings.theme) + 1) % order.length];
    changeSettings({ theme: next });
  }, [changeSettings, settings.theme]);

  const requestInstall = useCallback(() => {
    if (installed) {
      pushToast("Already installed", "Look for the Talk2Me icon on your home screen or desktop.", "success");
      return;
    }
    setShowInstall(true);
  }, [installed, pushToast]);

  const installNow = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setShowInstall(false);
      pushToast("Installing Talk2Me", "Your new studio will appear in a moment.", "success");
    }
    setDeferredPrompt(null);
  }, [deferredPrompt, pushToast]);

  const openPiP = useCallback(async () => {
    const api = (window as Window & { documentPictureInPicture?: { requestWindow: (options: { width: number; height: number }) => Promise<Window> } }).documentPictureInPicture;
    if (!api) {
      pushToast("Floating mode needs Chrome or Edge", "Use the quick-capture bubble here, or install the app for a full-screen studio.", "default");
      return;
    }
    try {
      const pip = await api.requestWindow({ width: 390, height: 600 });
      const head = pip.document.head;
      const base = pip.document.createElement("base");
      base.href = document.baseURI;
      head.appendChild(base);
      const viewport = pip.document.createElement("meta");
      viewport.name = "viewport";
      viewport.content = "width=device-width, initial-scale=1";
      head.appendChild(viewport);
      document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
        head.appendChild(node.cloneNode(true));
      });
      pip.document.documentElement.dataset.theme = document.documentElement.dataset.theme ?? "light";
      pip.document.documentElement.lang = "en";
      pip.document.title = "Talk2Me — Quick capture";
      pip.document.body.className = "pip-body";
      pip.addEventListener("pagehide", () => setPipWindow(null));
      setPipWindow(pip);
      setWidgetOpen(true);
      pushToast("Floating widget opened", "Keep it above your other windows while you work.", "success");
    } catch (error) {
      if ((error as Error).name !== "NotAllowedError") {
        pushToast("Couldn’t open the floating widget", "Your browser may not support picture-in-picture windows.", "error");
      }
    }
  }, [pushToast]);

  const openStudioFromWidget = useCallback(() => {
    if (pipWindow) {
      pipWindow.close();
      setPipWindow(null);
    }
    setWidgetOpen(false);
    setView("studio");
    setMobileMenu(false);
  }, [pipWindow]);

  const enterApp = useCallback(() => {
    localStorage.setItem("talk2me:onboarded", "1");
    setShowOnboarding(false);
  }, []);

  const navigate = useCallback((next: View) => {
    setView(next);
    setMobileMenu(false);
  }, []);

  const openAuth = useCallback((mode: AuthMode = "login") => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);

  const openAccount = useCallback(() => {
    if (cloud.user) setView("account");
    else openAuth("login");
  }, [cloud.user, openAuth]);

  const handleAuthenticate = useCallback(
    async (mode: AuthMode, input: { email: string; password: string; name?: string }) => {
      const result = await cloud.authenticate(mode, input);
      if (result.ok) setAuthOpen(false);
      return result;
    },
    [cloud.authenticate]
  );

  const handleDeleteAccount = useCallback(async () => {
    if (
      !window.confirm(
        "Delete your Talk2Me account and every synced note? Notes on this device will stay, but the cloud copy cannot be recovered."
      )
    ) {
      return;
    }
    await cloud.removeCloudAccount();
  }, [cloud.removeCloudAccount]);

  const widgetProps = {
    phase,
    level,
    elapsed,
    text: draft.text,
    engine,
    nativeTyping,
    onToggleRecord: toggleRecording,
    onCopy: copyCurrent,
    onType: typeCurrent,
    onPopout: openPiP,
    onOpenStudio: openStudioFromWidget
  };

  const recent = useMemo(() => notes.slice(0, 3), [notes]);

  return (
    <div className="app-shell">
      <Sidebar
        view={view}
        onNavigate={navigate}
        noteCount={notes.length}
        engineReady={engine.state === "ready"}
        installed={installed}
        signedIn={Boolean(cloud.user)}
        syncState={cloud.syncState}
        onInstall={requestInstall}
        mobileOpen={mobileMenu}
        onClose={() => setMobileMenu(false)}
      />
      {mobileMenu && <button className="sidebar-scrim" aria-label="Close menu" onClick={() => setMobileMenu(false)} />}

      <div className="app-main">
        <TopBar
          view={view}
          theme={settings.theme}
          installed={installed}
          user={cloud.user}
          syncState={cloud.syncState}
          onMenu={() => setMobileMenu(true)}
          onTheme={cycleTheme}
          onInstall={requestInstall}
          onAccount={openAccount}
        />

        <main className="main-content">
          {view === "studio" && (
            <StudioView
              draft={draft}
              notes={recent}
              phase={phase}
              level={level}
              elapsed={elapsed}
              engine={engine}
              modelName={modelName(settings.model)}
              languageLabel={languageLabel(settings.language)}
              savedFlash={savedFlash}
              nativeTyping={nativeTyping}
              onToggleRecord={toggleRecording}
              onUpload={handleUpload}
              onPrepare={prepareEngine}
              onNavigate={navigate}
              onTitle={(title) => setDraft((current) => ({ ...current, title, updatedAt: Date.now() }))}
              onText={(text) => setDraft((current) => ({ ...current, text, updatedAt: Date.now() }))}
              onSave={() => void saveCurrent()}
              onCopy={() => void copyCurrent()}
              onType={() => void typeCurrent()}
              onMarkdown={() => exportMarkdown()}
              onDocx={() => void exportDocx()}
              onClear={() => {
                setDraft((current) => ({ ...current, text: "", title: "", updatedAt: Date.now() }));
                setPhase("idle");
                setElapsed(0);
              }}
              onOpenNote={openNote}
            />
          )}

          {view === "library" && (
            <LibraryView
              notes={notes}
              onOpen={openNote}
              onDelete={(id) => void deleteNoteById(id)}
              onMarkdown={exportMarkdown}
              onDocx={(note) => void exportDocx(note)}
              onNew={() => void startNewNote()}
            />
          )}

          {view === "account" && (
            <AccountView
              user={cloud.user}
              authReady={cloud.authReady}
              sessions={cloud.sessions}
              notes={notes}
              syncState={cloud.syncState}
              syncError={cloud.syncError}
              lastSyncedAt={cloud.lastSyncedAt}
              onOpenAuth={openAuth}
              onSync={() => void cloud.syncNow({ manual: true })}
              onLogout={() => void cloud.logout()}
              onDeleteAccount={() => void handleDeleteAccount()}
              onRevokeSession={(id) => void cloud.revokeSession(id)}
              onRefreshSessions={() => void cloud.refreshSessions()}
            />
          )}

          {view === "settings" && (
            <SettingsView
              settings={settings}
              engine={engine}
              noteCount={notes.length}
              installed={installed}
              nativeTyping={nativeTyping}
              onChange={changeSettings}
              onPrepare={() => void prepareEngine()}
              onInstall={requestInstall}
              onClear={() => void clearLibrary()}
            />
          )}
        </main>
      </div>

      <MobileNav view={view} onNavigate={navigate} signedIn={Boolean(cloud.user)} syncState={cloud.syncState} />

      {!pipWindow && (
        <Widget
          {...widgetProps}
          open={widgetOpen}
          inPip={false}
          onToggleOpen={() => setWidgetOpen((open) => !open)}
        />
      )}
      {pipWindow &&
        createPortal(
          <Widget
            {...widgetProps}
            open
            inPip
            onToggleOpen={() => undefined}
          />,
          pipWindow.document.body
        )}

      <Toasts toasts={toasts} onDismiss={dismissToast} />
      <InstallDialog
        open={showInstall}
        installed={installed}
        canPrompt={Boolean(deferredPrompt)}
        isIOS={isIOS}
        onClose={() => setShowInstall(false)}
        onInstall={() => void installNow()}
      />
      <AuthDialog
        open={authOpen}
        initialMode={authMode}
        busy={cloud.authBusy}
        onClose={() => setAuthOpen(false)}
        onSubmit={handleAuthenticate}
      />
      {showOnboarding && <Onboarding onEnter={enterApp} onInstall={requestInstall} />}
    </div>
  );
}
