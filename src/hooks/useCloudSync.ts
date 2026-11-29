import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { Note, SyncState } from "../lib/types";
import {
  CloudError,
  deleteCloudAccount,
  getMe,
  getSessions,
  revokeSession as revokeCloudSession,
  signIn,
  signOut,
  signUp,
  syncCloud,
  type CloudSession,
  type CloudUser
} from "../lib/cloud";
import { mergeTombstones, readTombstones } from "../lib/tombstones";
import { mergeNotes, pickDraft, syncFingerprint } from "../lib/sync";

export type { SyncState } from "../lib/types";
export type AuthMode = "login" | "signup";

interface Options {
  notes: Note[];
  draft: Note;
  notesLoaded: boolean;
  setNotes: Dispatch<SetStateAction<Note[]>>;
  setDraft: Dispatch<SetStateAction<Note>>;
  pushToast: (title: string, detail?: string, tone?: "default" | "success" | "error") => void;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

const LAST_SYNC_KEY = "talk2me:last-sync";
const SYNC_DEBOUNCE_MS = 2800;
const SYNC_INTERVAL_MS = 5 * 60 * 1000;

function readLastSynced(): number | null {
  const value = Number(localStorage.getItem(LAST_SYNC_KEY));
  return Number.isFinite(value) && value > 0 ? value : null;
}

function friendlyCloudError(error: unknown): string {
  if (error instanceof CloudError) return error.message;
  return "Sync couldn’t finish. Please try again.";
}

export function useCloudSync({ notes, draft, notesLoaded, setNotes, setDraft, pushToast }: Options) {
  const [user, setUser] = useState<CloudUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [sessions, setSessions] = useState<CloudSession[]>([]);
  const [syncState, setSyncState] = useState<SyncState>("local");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() => readLastSynced());

  const notesRef = useRef(notes);
  const draftRef = useRef(draft);
  const notesLoadedRef = useRef(notesLoaded);
  const userRef = useRef<CloudUser | null>(null);
  const syncingRef = useRef(false);
  const lastPushedRef = useRef("");

  notesRef.current = notes;
  draftRef.current = draft;
  notesLoadedRef.current = notesLoaded;

  const syncNow = useCallback(
    async (options: { manual?: boolean; quiet?: boolean } = {}) => {
      const currentUser = userRef.current;
      if (!currentUser || !notesLoadedRef.current || syncingRef.current) return;
      syncingRef.current = true;
      setSyncState("syncing");
      setSyncError(null);
      try {
        const localTombstones = readTombstones();
        const currentDraft = draftRef.current;
        const response = await syncCloud({
          notes: notesRef.current,
          deletions: localTombstones,
          draft: currentDraft.text.trim() ? currentDraft : null
        });
        const tombstones = mergeTombstones(localTombstones, response.deletions);
        const mergedNotes = mergeNotes(notesRef.current, response.notes, tombstones);
        const nextDraft = pickDraft(draftRef.current, response.draft);
        setNotes(mergedNotes);
        if (
          nextDraft.id !== draftRef.current.id ||
          nextDraft.updatedAt !== draftRef.current.updatedAt ||
          nextDraft.text !== draftRef.current.text
        ) {
          setDraft(nextDraft);
        }
        setUser(response.user);
        userRef.current = response.user;
        const syncedAt = Date.now();
        setLastSyncedAt(syncedAt);
        localStorage.setItem(LAST_SYNC_KEY, String(syncedAt));
        lastPushedRef.current = syncFingerprint(mergedNotes, nextDraft);
        setSyncState("synced");
        setSyncError(null);
        if (options.manual) {
          pushToast("Everything is in sync", "Your words are ready on every device you use.", "success");
        }
      } catch (error) {
        const message = friendlyCloudError(error);
        if (error instanceof CloudError && error.status === 401) {
          setUser(null);
          userRef.current = null;
          setSessions([]);
          setSyncState("local");
          if (options.manual) pushToast("Your session expired", "Sign in again to keep syncing.", "error");
        } else {
          setSyncState(error instanceof CloudError && error.status === 0 ? "offline" : "error");
          setSyncError(message);
          if (options.manual) pushToast("Couldn’t sync just now", message, "error");
        }
      } finally {
        syncingRef.current = false;
      }
    },
    [pushToast, setDraft, setNotes]
  );

  const refreshSessions = useCallback(async () => {
    if (!userRef.current) return;
    try {
      const result = await getSessions();
      setSessions(result.sessions);
    } catch (error) {
      if (error instanceof CloudError && error.status === 401) {
        userRef.current = null;
        setUser(null);
        setSessions([]);
        setSyncState("local");
      }
    }
  }, []);

  const authenticate = useCallback(
    async (mode: AuthMode, input: { email: string; password: string; name?: string }): Promise<AuthResult> => {
      setAuthBusy(true);
      try {
        const result =
          mode === "signup"
            ? await signUp({ email: input.email, password: input.password, name: input.name ?? "" })
            : await signIn({ email: input.email, password: input.password });
        userRef.current = result.user;
        setUser(result.user);
        setSyncState("syncing");
        setSyncError(null);
        lastPushedRef.current = "";
        pushToast(
          mode === "signup" ? "Your studio is ready" : "Welcome back",
          "Only text notes sync — audio always stays on this device.",
          "success"
        );
        window.setTimeout(() => void syncNow({ quiet: true }), 80);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: friendlyCloudError(error) };
      } finally {
        setAuthBusy(false);
      }
    },
    [pushToast, syncNow]
  );

  const logout = useCallback(async (): Promise<boolean> => {
    try {
      await signOut();
    } catch (error) {
      pushToast("Couldn’t sign out", friendlyCloudError(error), "error");
      return false;
    }
    userRef.current = null;
    setUser(null);
    setSessions([]);
    setSyncState("local");
    setSyncError(null);
    lastPushedRef.current = "";
    pushToast("Signed out", "Your notes are still here on this device.", "default");
    return true;
  }, [pushToast]);

  const removeCloudAccount = useCallback(async (): Promise<boolean> => {
    try {
      await deleteCloudAccount();
    } catch (error) {
      pushToast("Couldn’t delete your account", friendlyCloudError(error), "error");
      return false;
    }
    userRef.current = null;
    setUser(null);
    setSessions([]);
    setSyncState("local");
    setSyncError(null);
    lastPushedRef.current = "";
    pushToast("Account deleted", "Your cloud copy is gone. Notes on this device are untouched.", "success");
    return true;
  }, [pushToast]);

  const revokeSession = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await revokeCloudSession(id);
        await refreshSessions();
        pushToast("Device signed out", "It can no longer see your synced notes.", "success");
        return true;
      } catch (error) {
        pushToast("Couldn’t sign out that device", friendlyCloudError(error), "error");
        return false;
      }
    },
    [pushToast, refreshSessions]
  );

  useEffect(() => {
    let alive = true;
    getMe()
      .then(({ user: nextUser }) => {
        if (!alive) return;
        userRef.current = nextUser;
        setUser(nextUser);
        setSyncState("syncing");
      })
      .catch(() => {
        /* Local-only mode is a valid first-class state. */
      })
      .finally(() => {
        if (alive) setAuthReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (user) void refreshSessions();
    else setSessions([]);
  }, [refreshSessions, user]);

  const fingerprint = syncFingerprint(notes, draft);
  useEffect(() => {
    if (!user || !notesLoaded) return;
    if (fingerprint === lastPushedRef.current) return;
    const timer = window.setTimeout(() => void syncNow({ quiet: true }), SYNC_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [fingerprint, notesLoaded, syncNow, user]);

  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) void syncNow({ quiet: true });
    }, SYNC_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [syncNow, user]);

  useEffect(() => {
    const onOnline = () => {
      if (userRef.current && notesLoadedRef.current) void syncNow({ quiet: true });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [syncNow]);

  return {
    user,
    authReady,
    authBusy,
    sessions,
    syncState,
    syncError,
    lastSyncedAt,
    authenticate,
    logout,
    removeCloudAccount,
    refreshSessions,
    revokeSession,
    syncNow
  };
}
