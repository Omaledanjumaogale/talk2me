<script lang="ts">
  import { onMount } from "svelte";
  import Sidebar from "$lib/components/Sidebar.svelte";
  import MobileNav from "$lib/components/MobileNav.svelte";
  import TopBar from "$lib/components/TopBar.svelte";
  import StudioView from "$lib/components/StudioView.svelte";
  import LibraryView from "$lib/components/LibraryView.svelte";
  import SettingsView from "$lib/components/SettingsView.svelte";
  import AccountView from "$lib/components/AccountView.svelte";
  import AuthDialog from "$lib/components/AuthDialog.svelte";
  import Widget from "$lib/components/Widget.svelte";
  import Toasts from "$lib/components/Toasts.svelte";
  import Onboarding from "$lib/components/Onboarding.svelte";
  import InstallDialog from "$lib/components/InstallDialog.svelte";
  import { VoiceRecorder, decodeToMono16k, prepareForWhisper, looksDegraded, playCue, microphoneSupported, formatDuration } from "$lib/audio";
  import { WhisperClient, type EngineEvent } from "$lib/stt";
  import { DEFAULT_SETTINGS, loadSettings, persistSettings, resolveTheme } from "$lib/settings";
  import { clearNotes, listNotes, removeNote, saveNote } from "$lib/db";
  import type { AppSettings, EngineStatus, Note, RecordPhase, ThemeMode, ToastMessage, View } from "$lib/types";
  import { downloadDocx, downloadMarkdown, wordCount } from "$lib/export";
  import { titleFromText } from "$lib/format";
  import { LANGUAGES, modelName } from "$lib/models";
  import { copyText, desktopBridge, typeAnywhere } from "$lib/clipboard";
  import { addTombstone, addTombstones } from "$lib/tombstones";
  import {
    CloudError, deleteCloudAccount, getMe, getSessions, revokeSession as revokeCloudSession,
    signIn, signOut, signUp, syncCloud, type CloudSession, type CloudUser
  } from "$lib/cloud";
  import { mergeTombstones, readTombstones } from "$lib/tombstones";
  import { mergeNotes, pickDraft, syncFingerprint } from "$lib/sync";

  type AuthMode = "login" | "signup";

  function uid(): string {
    return globalThis.crypto?.randomUUID?.() ?? `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
  function createDraft(settings: AppSettings): Note {
    const now = Date.now();
    return {
      id: uid(), title: "", text: "", createdAt: now, updatedAt: now,
      durationSec: 0, language: settings.language, model: settings.model
    };
  }
  function loadDraft(settings: AppSettings): Note {
    try {
      const raw = localStorage.getItem("talk2me:draft");
      if (raw) {
        const parsed = JSON.parse(raw) as Note;
        if (parsed && typeof parsed.text === "string" && parsed.id) return parsed;
      }
    } catch { /* fall through */ }
    const blank = createDraft(settings);
    return { ...blank, createdAt: 0, updatedAt: 0 };
  }
  function readReadyModels(): string[] {
    try { return JSON.parse(localStorage.getItem("talk2me:ready-models") ?? "[]") as string[]; }
    catch { return []; }
  }
  function markModelReady(model: string): void {
    const ready = new Set(readReadyModels());
    ready.add(model);
    localStorage.setItem("talk2me:ready-models", JSON.stringify([...ready]));
  }
  function friendlyError(error: unknown): string {
    const message = error instanceof Error ? error.message : String(error);
    if (/notallowed|permission|denied/i.test(message)) return "Microphone access is blocked. Allow the mic in your browser settings, then try again.";
    if (/notfound|requested device/i.test(message)) return "No microphone was found. Connect one and try again.";
    if (/fetch|network|locate|download|proxy|status code/i.test(message)) return "The speech model couldn’t load. Connect once to download it — after that, Talk2Me runs offline.";
    if (/memory|allocation|out of memory|oom/i.test(message)) return "This device ran out of memory. Choose the Tiny model in Settings, then try a shorter note.";
    if (/too short|no words|empty/i.test(message)) return message;
    return message || "Something went wrong. Please try again.";
  }
  function languageLabel(code: string): string {
    return LANGUAGES.find((language) => language.code === code)?.label ?? "Auto-detect";
  }
  function friendlyCloudError(error: unknown): string {
    if (error instanceof CloudError) return error.message;
    return "Sync couldn’t finish. Please try again.";
  }
  function readLastSynced(): number | null {
    const value = Number(localStorage.getItem("talk2me:last-sync"));
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  let settings = $state<AppSettings>({ ...DEFAULT_SETTINGS });
  let view = $state<View>("studio");
  let notes = $state<Note[]>([]);
  let notesLoaded = $state(false);
  let draft = $state<Note>(createDraft(DEFAULT_SETTINGS));
  let authOpen = $state(false);
  let authMode = $state<AuthMode>("login");
  let phase = $state<RecordPhase>("idle");
  let level = $state(0);
  let elapsed = $state(0);
  let engine = $state<EngineStatus>({ state: "cold", progress: 0, detail: "Download once, then work offline." });
  let toasts = $state<ToastMessage[]>([]);
  let savedFlash = $state(false);
  let showOnboarding = $state(false);
  let showInstall = $state(false);
  let deferredPrompt = $state<any>(null);
  let installed = $state(false);
  let widgetOpen = $state(false);
  let pipWindow: Window | null = $state(null);
  let mobileMenu = $state(false);
  let nativeTyping = $state(false);
  let isIOS = $state(false);
  let authReady = $state(false);
  let authBusy = $state(false);
  let user = $state<CloudUser | null>(null);
  let sessions = $state<CloudSession[]>([]);
  let syncState = $state<"local" | "syncing" | "synced" | "offline" | "error">("local");
  let syncError = $state<string | null>(null);
  let lastSyncedAt = $state<number | null>(null);

  let recorder: VoiceRecorder | null = null;
  let whisper: WhisperClient | null = null;
  let timer: number | null = null;
  let toastId = 0;
  let savedTimer: number | null = null;
  let syncing = false;
  let lastPushed = "";
  let pipTimer: number | null = null;

  function pushToast(title: string, detail?: string, tone: ToastMessage["tone"] = "default") {
    const id = ++toastId;
    toasts = [...toasts.slice(-3), { id, title, detail, tone }];
    window.setTimeout(() => { toasts = toasts.filter((toast) => toast.id !== id); }, 4600);
  }
  function dismissToast(id: number) { toasts = toasts.filter((toast) => toast.id !== id); }
  function getWhisper(): WhisperClient {
    if (!whisper) whisper = new WhisperClient();
    return whisper;
  }
  function flashSaved() {
    savedFlash = true;
    if (savedTimer) window.clearTimeout(savedTimer);
    savedTimer = window.setTimeout(() => (savedFlash = false), 2200);
  }
  function applyEngineEvent(event: EngineEvent) {
    engine = {
      ...engine,
      state: event.stage === "transcribing" ? "transcribing" : event.stage === "ready" ? "ready" : "loading",
      progress: event.stage === "transcribing" ? 100 : event.progress,
      detail: event.detail,
      file: event.file,
      error: undefined
    };
  }
  function appendTranscript(text: string): string {
    const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (!clean) throw new Error("We didn’t catch any words. Try speaking a little closer to the mic.");
    const joined = draft.text.trim() ? `${draft.text.trimEnd()} ${clean}` : clean;
    draft = {
      ...draft,
      text: joined,
      title: draft.title.trim() ? draft.title : titleFromText(joined),
      updatedAt: Date.now()
    };
    return clean;
  }
  async function transcribeAudio(audio: Float32Array, durationSec: number) {
    phase = "processing";
    elapsed = durationSec;
    engine = { ...engine, state: "loading", progress: 0, detail: "Opening the on-device engine…", error: undefined };
    try {
      const text = await getWhisper().transcribe(audio, {
        modelId: settings.model, language: settings.language, onEvent: applyEngineEvent
      });
      appendTranscript(text);
      if (looksDegraded(text)) {
        pushToast("Check that transcript", "The engine repeated itself. Switch to the Base model in Settings for a cleaner take.", "default");
      }
      draft = { ...draft, durationSec: draft.durationSec + durationSec };
      markModelReady(settings.model);
      engine = { state: "ready", progress: 100, detail: "Cached and ready for offline use." };
      phase = "done";
      flashSaved();
      pushToast("Your words are ready", `${wordCount(text)} words, transcribed on this device.`, "success");
    } catch (error) {
      const message = friendlyError(error);
      engine = { state: "error", progress: 0, detail: message, error: message };
      phase = "error";
      pushToast("Couldn’t finish that note", message, "error");
    }
  }
  async function stopRecording() {
    if (!recorder?.isRecording) return;
    phase = "processing";
    if (timer) window.clearInterval(timer);
    timer = null;
    playCue("stop", settings.soundCues);
    try {
      const capture = await recorder.stop();
      level = 0;
      if (capture.durationSec < 0.65) {
        phase = "error";
        engine = { ...engine, error: "That was a little too quick. Hold on, speak, then tap stop." };
        return;
      }
      elapsed = capture.durationSec;
      const prepared = prepareForWhisper(capture.audio);
      if (!prepared.speech || prepared.audio.length < 1600) {
        phase = "error";
        engine = {
          ...engine,
          error: "We didn’t hear any words. Check the right microphone is selected, unmute it, and speak a little closer."
        };
        return;
      }
      await transcribeAudio(prepared.audio, capture.durationSec);
    } catch (error) {
      const message = friendlyError(error);
      engine = { ...engine, state: "error", error: message, detail: message };
      phase = "error";
      pushToast("Recording stopped unexpectedly", message, "error");
    }
  }
  async function startRecording() {
    if (!microphoneSupported()) {
      phase = "error";
      engine = { ...engine, error: "This browser can’t access a microphone. Try Chrome, Edge, or Safari over HTTPS." };
      return;
    }
    phase = "requesting";
    engine = { ...engine, error: undefined };
    elapsed = 0;
    level = 0;
    recorder = new VoiceRecorder();
    try {
      await recorder.start((nextLevel) => (level = nextLevel));
      playCue("start", settings.soundCues);
      phase = "recording";
      const startedAt = performance.now();
      timer = window.setInterval(() => { elapsed = (performance.now() - startedAt) / 1000; }, 120);
    } catch (error) {
      phase = "error";
      engine = { ...engine, error: friendlyError(error) };
    }
  }
  function toggleRecording() {
    if (phase === "recording") void stopRecording();
    else if (phase !== "processing" && phase !== "requesting") void startRecording();
  }
  function cancelRecording() {
    if (phase !== "recording" && phase !== "requesting") return;
    recorder?.cancel();
    if (timer) window.clearInterval(timer);
    timer = null;
    level = 0;
    elapsed = 0;
    phase = "idle";
    pushToast("Recording discarded", "Your audio never left this device.");
  }
  async function prepareEngine() {
    if (engine.state === "loading") return;
    engine = { state: "loading", progress: 0, detail: `Preparing ${modelName(settings.model)}…` };
    try {
      await getWhisper().warmup(settings.model, applyEngineEvent);
      markModelReady(settings.model);
      engine = { state: "ready", progress: 100, detail: "Cached and ready for offline use." };
      pushToast("Offline engine ready", `${modelName(settings.model)} is cached on this device. You can disconnect now.`, "success");
    } catch (error) {
      const message = friendlyError(error);
      engine = { state: "error", progress: 0, detail: message, error: message };
      pushToast("The engine couldn’t prepare", message, "error");
    }
  }
  async function handleUpload(file: File) {
    if (phase === "recording") await stopRecording();
    phase = "processing";
    engine = { ...engine, state: "loading", progress: 0, detail: "Decoding your audio…", error: undefined };
    try {
      const decoded = await decodeToMono16k(file);
      const prepared = prepareForWhisper(decoded);
      if (!prepared.speech || prepared.audio.length < 1600) {
        throw new Error("That audio appears to be silent — there are no spoken words in it.");
      }
      await transcribeAudio(prepared.audio, decoded.length / 16000);
    } catch (error) {
      const message = friendlyError(error);
      engine = { state: "error", progress: 0, detail: message, error: message };
      phase = "error";
      pushToast("That audio couldn’t be read", message, "error");
    }
  }
  function buildCurrentNote(): Note {
    const text = draft.text.trim();
    return {
      ...draft, text, title: draft.title.trim() || titleFromText(text),
      updatedAt: Date.now(), language: settings.language, model: settings.model
    };
  }
  async function saveCurrent(): Promise<Note | null> {
    if (!draft.text.trim()) {
      pushToast("Nothing to save yet", "Speak or type a few words first.", "error");
      return null;
    }
    const note = buildCurrentNote();
    try {
      await saveNote(note);
      draft = note;
      notes = [note, ...notes.filter((item) => item.id !== note.id)].sort((a, b) => b.updatedAt - a.updatedAt);
      flashSaved();
      pushToast("Note saved", "It’s safe in your on-device library.", "success");
      return note;
    } catch {
      pushToast("Couldn’t save the note", "Your draft is still here. Try again in a moment.", "error");
      return null;
    }
  }
  async function startNewNote() {
    if (draft.text.trim()) {
      const saved = await saveCurrent();
      if (!saved) return;
    }
    draft = createDraft(settings);
    phase = "idle";
    elapsed = 0;
    level = 0;
    view = "studio";
    mobileMenu = false;
  }
  function openNote(note: Note) {
    draft = { ...note };
    phase = "idle";
    elapsed = note.durationSec;
    view = "studio";
  }
  async function deleteNoteById(id: string) {
    const target = notes.find((note) => note.id === id);
    if (!window.confirm(`Delete “${target?.title || "this note"}”? This can’t be undone.`)) return;
    addTombstone(id);
    await removeNote(id);
    notes = notes.filter((note) => note.id !== id);
    if (draft.id === id) {
      draft = createDraft(settings);
      phase = "idle";
      elapsed = 0;
    }
    pushToast("Note deleted", undefined, "default");
  }
  async function clearLibrary() {
    if (!window.confirm("Delete every saved note on this device? This cannot be undone.")) return;
    addTombstones(notes.map((note) => note.id));
    await clearNotes();
    notes = [];
    draft = createDraft(settings);
    phase = "idle";
    elapsed = 0;
    pushToast("Library cleared", "Talk2Me is a blank page again.");
  }
  function exportMarkdown(note?: Note) {
    const target = note ?? buildCurrentNote();
    if (!target.text.trim()) {
      pushToast("Nothing to export yet", "Add a few words first.", "error");
      return;
    }
    downloadMarkdown(target);
    pushToast("Markdown downloaded", "Your words are ready to go anywhere.", "success");
  }
  async function exportDocx(note?: Note) {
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
  }
  async function copyCurrent() {
    try {
      await copyText(draft.text);
      pushToast("Copied to clipboard", "Paste it into any app or field.", "success");
    } catch (error) {
      pushToast("Couldn’t copy", friendlyError(error), "error");
    }
  }
  async function typeCurrent() {
    try {
      const result = await typeAnywhere(draft.text);
      if (result === "native") pushToast("Sent to your active app", "Talk2Me typed your words for you.", "success");
      else if (result === "shared") pushToast("Shared", "Choose where to send your transcript.", "success");
      else pushToast("Copied — ready to paste", "Press Ctrl/Cmd + V in any field or app.", "success");
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      pushToast("Couldn’t send your words", friendlyError(error), "error");
    }
  }
  function changeSettings(patch: Partial<AppSettings>) {
    settings = { ...settings, ...patch };
    if (patch.model) {
      const ready = readReadyModels().includes(patch.model);
      engine = ready
        ? { state: "ready", progress: 100, detail: "Cached and ready for offline use." }
        : { state: "cold", progress: 0, detail: "Download once, then work offline." };
    }
  }
  function cycleTheme() {
    const order: ThemeMode[] = ["light", "dark", "system"];
    changeSettings({ theme: order[(order.indexOf(settings.theme) + 1) % order.length] });
  }
  function requestInstall() {
    if (installed) {
      pushToast("Already installed", "Look for the Talk2Me icon on your home screen or desktop.", "success");
      return;
    }
    showInstall = true;
  }
  async function installNow() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      showInstall = false;
      pushToast("Installing Talk2Me", "Your new studio will appear in a moment.", "success");
    }
    deferredPrompt = null;
  }
  function enterApp() {
    localStorage.setItem("talk2me:onboarded", "1");
    showOnboarding = false;
  }
  function navigate(next: View) {
    view = next;
    mobileMenu = false;
  }
  function openAuth(mode: AuthMode = "login") {
    authMode = mode;
    authOpen = true;
  }
  function openAccount() {
    if (user) view = "account";
    else openAuth("login");
  }

  async function refreshSessions() {
    if (!user) return;
    try {
      const result = await getSessions();
      sessions = result.sessions;
    } catch (error) {
      if (error instanceof CloudError && error.status === 401) {
        user = null;
        sessions = [];
        syncState = "local";
      }
    }
  }
  async function syncNow(options: { manual?: boolean; quiet?: boolean } = {}) {
    if (!user || !notesLoaded || syncing) return;
    syncing = true;
    syncState = "syncing";
    syncError = null;
    try {
      const localTombstones = readTombstones();
      const currentDraft = draft;
      const response = await syncCloud({
        notes, deletions: localTombstones, draft: currentDraft.text.trim() ? currentDraft : null
      });
      const tombstones = mergeTombstones(localTombstones, response.deletions);
      const mergedNotes = mergeNotes(notes, response.notes, tombstones);
      const nextDraft = pickDraft(draft, response.draft);
      notes = mergedNotes;
      if (nextDraft.id !== draft.id || nextDraft.updatedAt !== draft.updatedAt || nextDraft.text !== draft.text) {
        draft = nextDraft;
      }
      user = response.user;
      const syncedAt = Date.now();
      lastSyncedAt = syncedAt;
      localStorage.setItem("talk2me:last-sync", String(syncedAt));
      lastPushed = syncFingerprint(mergedNotes, nextDraft);
      syncState = "synced";
      syncError = null;
      if (options.manual) pushToast("Everything is in sync", "Your words are ready on every device you use.", "success");
    } catch (error) {
      const message = friendlyCloudError(error);
      if (error instanceof CloudError && error.status === 401) {
        user = null;
        sessions = [];
        syncState = "local";
        if (options.manual) pushToast("Your session expired", "Sign in again to keep syncing.", "error");
      } else {
        syncState = error instanceof CloudError && error.status === 0 ? "offline" : "error";
        syncError = message;
        if (options.manual) pushToast("Couldn’t sync just now", message, "error");
      }
    } finally {
      syncing = false;
    }
  }
  async function authenticate(mode: AuthMode, input: { email: string; password: string; name?: string }) {
    authBusy = true;
    try {
      const result = mode === "signup"
        ? await signUp({ email: input.email, password: input.password, name: input.name ?? "" })
        : await signIn({ email: input.email, password: input.password });
      user = result.user;
      syncState = "syncing";
      syncError = null;
      lastPushed = "";
      pushToast(mode === "signup" ? "Your studio is ready" : "Welcome back", "Only text notes sync — audio always stays on this device.", "success");
      window.setTimeout(() => void syncNow({ quiet: true }), 80);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: friendlyCloudError(error) };
    } finally {
      authBusy = false;
    }
  }
  async function logout() {
    try { await signOut(); }
    catch (error) { pushToast("Couldn’t sign out", friendlyCloudError(error), "error"); return; }
    user = null;
    sessions = [];
    syncState = "local";
    syncError = null;
    lastPushed = "";
    pushToast("Signed out", "Your notes are still here on this device.");
  }
  async function removeCloudAccount() {
    try { await deleteCloudAccount(); }
    catch (error) { pushToast("Couldn’t delete your account", friendlyCloudError(error), "error"); return; }
    user = null;
    sessions = [];
    syncState = "local";
    syncError = null;
    lastPushed = "";
    pushToast("Account deleted", "Your cloud copy is gone. Notes on this device are untouched.", "success");
  }
  async function revokeSession(id: string) {
    try {
      await revokeCloudSession(id);
      await refreshSessions();
      pushToast("Device signed out", "It can no longer see your synced notes.", "success");
    } catch (error) {
      pushToast("Couldn’t sign out that device", friendlyCloudError(error), "error");
    }
  }
  function handleDeleteAccount() {
    if (!window.confirm("Delete your Talk2Me account and every synced note? Notes on this device will stay, but the cloud copy cannot be recovered.")) return;
    void removeCloudAccount();
  }

  async function openPiP() {
    const api = (window as Window & { documentPictureInPicture?: { requestWindow: (options: { width: number; height: number }) => Promise<Window> } }).documentPictureInPicture;
    if (!api) {
      pushToast("Floating mode needs Chrome or Edge", "Use the quick-capture bubble here, or install the app for a full-screen studio.");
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
      document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => head.appendChild(node.cloneNode(true)));
      pip.document.documentElement.dataset.theme = document.documentElement.dataset.theme ?? "light";
      pip.document.documentElement.lang = "en";
      pip.document.title = "Talk2Me — Quick capture";
      pip.document.body.className = "pip-body";
      pip.document.body.innerHTML = [
        '<section class="widget-panel in-pip">',
        '<header class="widget-head"><span class="widget-brand"><img src="/logo-mark.svg" width="28" height="28" alt="" /><span><strong>Quick capture</strong><small>Talk2Me</small></span></span><span class="widget-head-actions"><span class="widget-live-chip"><span class="status-dot is-live"></span> floating</span></span></header>',
        '<div class="widget-stage"><button id="pip-record" class="widget-record" aria-label="Toggle recording">●</button><div class="widget-timer"><strong id="pip-time">00:00</strong><span id="pip-state">ready</span></div><div class="widget-wave"><span class="pip-bars" style="font-size:20px;letter-spacing:3px;opacity:.55">▮▮▮▮</span></div></div>',
        '<div class="widget-progress" id="pip-progress-wrap" style="display:none"><span id="pip-progress" style="width:6%"></span></div>',
        '<div class="widget-transcript"><p id="pip-text" class="widget-placeholder">Your latest words appear here, ready to send.</p></div>',
        '<div class="widget-actions"><button id="pip-copy">Copy</button><button id="pip-type">Paste</button><button id="pip-studio">Studio</button></div>',
        '<footer class="widget-foot"><span><span class="status-dot is-live"></span> On-device</span><span class="widget-brand-line">talk2me</span></footer>',
        '</section>'
      ].join("");
      const rec = pip.document.getElementById("pip-record") as HTMLButtonElement;
      const time = pip.document.getElementById("pip-time") as HTMLElement;
      const state = pip.document.getElementById("pip-state") as HTMLElement;
      const progressWrap = pip.document.getElementById("pip-progress-wrap") as HTMLElement;
      const progress = pip.document.getElementById("pip-progress") as HTMLElement;
      const text = pip.document.getElementById("pip-text") as HTMLElement;
      const copy = pip.document.getElementById("pip-copy") as HTMLButtonElement;
      const type = pip.document.getElementById("pip-type") as HTMLButtonElement;
      const studio = pip.document.getElementById("pip-studio") as HTMLButtonElement;
      const update = () => {
        const recording = phase === "recording";
        const busy = phase === "requesting" || phase === "processing";
        rec.textContent = recording ? "■" : "●";
        rec.classList.toggle("is-recording", recording);
        rec.disabled = busy;
        time.textContent = formatDuration(elapsed);
        state.textContent = recording ? "listening" : busy ? "thinking" : "ready";
        progressWrap.style.display = busy ? "block" : "none";
        progress.style.width = Math.max(6, engine.progress) + "%";
        const preview = draft.text.trim();
        text.textContent = preview ? (preview.length > 260 ? preview.slice(0, 260) + "…" : preview) : "Your latest words appear here, ready to send.";
        text.className = preview ? "" : "widget-placeholder";
        copy.disabled = !preview;
        type.disabled = !preview;
      };
      rec.addEventListener("click", toggleRecording);
      copy.addEventListener("click", () => void copyCurrent());
      type.addEventListener("click", () => void typeCurrent());
      studio.addEventListener("click", () => { pip.close(); });
      update();
      pipTimer = pip.setInterval(update, 220);
      pip.addEventListener("pagehide", () => {
        if (pipTimer) pip.clearInterval(pipTimer);
        pipTimer = null;
        pipWindow = null;
        widgetOpen = false;
      });
      pipWindow = pip;
      widgetOpen = true;
      pushToast("Floating widget opened", "Keep it above your other windows while you work.", "success");
    } catch (error) {
      if ((error as Error).name !== "NotAllowedError") {
        pushToast("Couldn’t open the floating widget", "Your browser may not support picture-in-picture windows.", "error");
      }
    }
  }
  function openStudioFromWidget() {
    if (pipWindow) { pipWindow.close(); pipWindow = null; }
    widgetOpen = false;
    view = "studio";
    mobileMenu = false;
  }

  $effect(() => {
    if (typeof document === "undefined") return;
    const theme = settings.theme;
    document.documentElement.dataset.theme = resolveTheme(theme);
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => { document.documentElement.dataset.theme = media.matches ? "dark" : "light"; };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  });
  $effect(() => {
    if (typeof localStorage === "undefined") return;
    persistSettings(settings);
  });
  $effect(() => {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem("talk2me:draft", JSON.stringify(draft));
  });
  $effect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (view === "studio") url.searchParams.delete("view");
    else url.searchParams.set("view", view);
    url.searchParams.delete("action");
    history.replaceState({}, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  $effect(() => {
    const fingerprint = syncFingerprint(notes, draft);
    if (!user || !notesLoaded || fingerprint === lastPushed) return;
    const timeout = window.setTimeout(() => void syncNow({ quiet: true }), 2800);
    return () => window.clearTimeout(timeout);
  });
  $effect(() => {
    if (user?.id) void refreshSessions();
    else sessions = [];
  });
  $effect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) void syncNow({ quiet: true });
    }, 5 * 60 * 1000);
    return () => window.clearInterval(interval);
  });

  onMount(() => {
    const loaded = loadSettings();
    settings = loaded;
    draft = loadDraft(loaded);
    lastSyncedAt = readLastSynced();
    const params = new URLSearchParams(window.location.search);
    const initial = params.get("view");
    if (initial === "library" || initial === "account" || initial === "settings") view = initial;
    installed = window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    nativeTyping = Boolean(desktopBridge());
    isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    showOnboarding = localStorage.getItem("talk2me:onboarded") !== "1";
    const ready = readReadyModels().includes(loaded.model);
    engine = ready
      ? { state: "ready", progress: 100, detail: "Cached and ready for offline use." }
      : { state: "cold", progress: 0, detail: "Download once, then work offline." };

    void listNotes().then((loadedNotes) => { notes = loadedNotes; }).finally(() => (notesLoaded = true));
    authReady = true;
    void getMe().then(({ user: nextUser }) => {
      user = nextUser;
      syncState = "syncing";
    }).catch(() => { /* Local-only is a valid first-class state. */ });

    const onPrompt = (event: Event) => { event.preventDefault(); deferredPrompt = event; };
    const onInstalled = () => {
      installed = true;
      deferredPrompt = null;
      pushToast("Talk2Me is installed", "Find the icon on your home screen or desktop.", "success");
    };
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
    const onOnline = () => { if (user && notesLoaded) void syncNow({ quiet: true }); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("keydown", onKey);
    window.addEventListener("online", onOnline);

    return () => {
      recorder?.cancel();
      whisper?.dispose();
      if (timer) window.clearInterval(timer);
      if (savedTimer) window.clearTimeout(savedTimer);
      if (pipTimer) window.clearInterval(pipTimer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("online", onOnline);
    };
  });
</script>

<svelte:head>
  <title>Talk2Me — Offline Voice to Text</title>
  <meta name="apple-mobile-web-app-capable" content="yes" />
</svelte:head>

<div class="app-shell">
  <Sidebar
    {view}
    onNavigate={navigate}
    noteCount={notes.length}
    engineReady={engine.state === "ready"}
    {installed}
    signedIn={Boolean(user)}
    {syncState}
    onInstall={requestInstall}
    mobileOpen={mobileMenu}
    onClose={() => (mobileMenu = false)}
  />
  {#if mobileMenu}
    <button class="sidebar-scrim" aria-label="Close menu" onclick={() => (mobileMenu = false)}></button>
  {/if}

  <div class="app-main">
    <TopBar
      {view}
      theme={settings.theme}
      {installed}
      {user}
      {syncState}
      onMenu={() => (mobileMenu = true)}
      onTheme={cycleTheme}
      onInstall={requestInstall}
      onAccount={openAccount}
    />

    <main class="main-content">
      {#if view === "studio"}
        <StudioView
          {draft}
          notes={notes.slice(0, 3)}
          {phase}
          {level}
          {elapsed}
          {engine}
          modelName={modelName(settings.model)}
          languageLabel={languageLabel(settings.language)}
          {savedFlash}
          {nativeTyping}
          onToggleRecord={toggleRecording}
          onUpload={(file) => void handleUpload(file)}
          onPrepare={() => void prepareEngine()}
          onNavigate={navigate}
          onTitle={(title) => (draft = { ...draft, title, updatedAt: Date.now() })}
          onText={(text) => (draft = { ...draft, text, updatedAt: Date.now() })}
          onSave={() => void saveCurrent()}
          onCopy={() => void copyCurrent()}
          onType={() => void typeCurrent()}
          onMarkdown={() => exportMarkdown()}
          onDocx={() => void exportDocx()}
          onClear={() => {
            draft = { ...draft, text: "", title: "", updatedAt: Date.now() };
            phase = "idle";
            elapsed = 0;
          }}
          onOpenNote={openNote}
        />
      {:else if view === "library"}
        <LibraryView
          {notes}
          onOpen={openNote}
          onDelete={(id) => void deleteNoteById(id)}
          onMarkdown={exportMarkdown}
          onDocx={(note) => void exportDocx(note)}
          onNew={() => void startNewNote()}
        />
      {:else if view === "account"}
        <AccountView
          {user}
          {authReady}
          {sessions}
          {notes}
          {syncState}
          {syncError}
          {lastSyncedAt}
          onOpenAuth={openAuth}
          onSync={() => void syncNow({ manual: true })}
          onLogout={() => void logout()}
          onDeleteAccount={handleDeleteAccount}
          onRevokeSession={(id) => void revokeSession(id)}
          onRefreshSessions={() => void refreshSessions()}
        />
      {:else if view === "settings"}
        <SettingsView
          {settings}
          {engine}
          noteCount={notes.length}
          {installed}
          {nativeTyping}
          onChange={changeSettings}
          onPrepare={() => void prepareEngine()}
          onInstall={requestInstall}
          onClear={() => void clearLibrary()}
        />
      {/if}
    </main>
  </div>

  <MobileNav {view} onNavigate={navigate} signedIn={Boolean(user)} {syncState} />

  {#if !pipWindow}
    <Widget
      open={widgetOpen}
      inPip={false}
      {phase}
      {level}
      {elapsed}
      text={draft.text}
      {engine}
      {nativeTyping}
      onToggleOpen={() => (widgetOpen = !widgetOpen)}
      onToggleRecord={toggleRecording}
      onCopy={() => void copyCurrent()}
      onType={() => void typeCurrent()}
      onPopout={() => void openPiP()}
      onOpenStudio={openStudioFromWidget}
    />
  {/if}

  <Toasts {toasts} onDismiss={dismissToast} />
  <InstallDialog
    open={showInstall}
    {installed}
    canPrompt={Boolean(deferredPrompt)}
    {isIOS}
    onClose={() => (showInstall = false)}
    onInstall={() => void installNow()}
  />
  <AuthDialog
    open={authOpen}
    initialMode={authMode}
    busy={authBusy}
    onClose={() => (authOpen = false)}
    onSubmit={authenticate}
  />
  {#if showOnboarding}
    <Onboarding onEnter={enterApp} onInstall={requestInstall} />
  {/if}
</div>
