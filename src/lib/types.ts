export type View = "studio" | "library" | "account" | "settings";

export type SyncState = "local" | "syncing" | "synced" | "offline" | "error";

export type ThemeMode = "light" | "dark" | "system";

export type RecordPhase = "idle" | "requesting" | "recording" | "processing" | "done" | "error";

export interface Note {
  id: string;
  title: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  durationSec: number;
  language: string;
  model: string;
  pinned?: boolean;
}

export interface EngineStatus {
  state: "cold" | "loading" | "ready" | "transcribing" | "error";
  progress: number;
  detail: string;
  file?: string;
  error?: string;
}

export interface ToastMessage {
  id: number;
  title: string;
  detail?: string;
  tone?: "default" | "success" | "error";
}

export interface AppSettings {
  theme: ThemeMode;
  model: string;
  language: string;
  autoSave: boolean;
  soundCues: boolean;
}
