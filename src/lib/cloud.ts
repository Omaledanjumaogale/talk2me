import type { Note } from "./types";

export interface CloudUser {
  id: string;
  email: string;
  name: string;
  createdAt: number;
}

export interface CloudSession {
  id: string;
  userAgent: string;
  createdAt: number;
  lastSeen: number;
  expiresAt: number;
  current: boolean;
}

export interface CloudDeletion {
  id: string;
  deletedAt: number;
}

export interface SyncResponse {
  user: CloudUser;
  notes: Note[];
  deletions: CloudDeletion[];
  draft: Note | null;
  serverTime: number;
}

export interface SyncPayload {
  notes: Note[];
  deletions: CloudDeletion[];
  draft: Note | null;
}

export class CloudError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "CloudError";
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...(init.headers ?? {})
      }
    });
  } catch {
    throw new CloudError("Sync is unreachable right now. Check your connection and try again.", 0);
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new CloudError("The sync service isn’t available at this address yet.", response.status);
  }
  if (!response.ok) {
    const message =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : "Something went wrong. Please try again.";
    throw new CloudError(message, response.status);
  }
  return data as T;
}

export function signUp(input: { email: string; password: string; name: string }): Promise<{ user: CloudUser }> {
  return request("/api/auth/signup", { method: "POST", body: JSON.stringify(input) });
}

export function signIn(input: { email: string; password: string }): Promise<{ user: CloudUser }> {
  return request("/api/auth/login", { method: "POST", body: JSON.stringify(input) });
}

export function signOut(): Promise<{ ok: boolean }> {
  return request("/api/auth/logout", { method: "POST", body: "{}" });
}

export function getMe(): Promise<{ user: CloudUser; sessionId: string }> {
  return request("/api/auth/me");
}

export function getSessions(): Promise<{ sessions: CloudSession[]; currentSessionId: string }> {
  return request("/api/auth/sessions");
}

export function revokeSession(id: string): Promise<{ ok: boolean }> {
  return request("/api/auth/sessions", { method: "DELETE", body: JSON.stringify({ id }) });
}

export function deleteCloudAccount(): Promise<{ ok: boolean }> {
  return request("/api/auth/account", { method: "DELETE", body: "{}" });
}

export function syncCloud(payload: SyncPayload): Promise<SyncResponse> {
  return request("/api/sync", { method: "POST", body: JSON.stringify(payload) });
}
