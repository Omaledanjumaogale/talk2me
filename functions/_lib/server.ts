/**
 * Talk2Me sync API — Cloudflare Pages Functions + D1.
 *
 * The API is intentionally same-origin only. Auth uses an HttpOnly session
 * cookie; notes are stored as text and audio is never uploaded.
 */

export interface Env {
  DB: D1Database;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  password_salt: string;
  password_iterations: number;
  created_at: number;
}

interface SessionRow {
  session_id: string;
  user_id: string;
  email: string;
  name: string;
  created_at: number;
  last_seen: number;
  expires_at: number;
  user_agent: string;
}

interface NoteRow {
  id: string;
  title: string;
  text: string;
  created_at: number;
  updated_at: number;
  duration_sec: number;
  language: string;
  model: string;
  deleted_at: number | null;
}

interface DraftRow {
  payload: string;
  updated_at: number;
}

interface ClientNote {
  id: string;
  title: string;
  text: string;
  createdAt: number;
  updatedAt: number;
  durationSec: number;
  language: string;
  model: string;
}

interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: number;
}

interface SessionContext {
  sessionId: string;
  tokenHash: string;
  user: PublicUser;
  email: string;
  lastSeen: number;
}

const COOKIE_NAME = "t2m_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_REFRESH_MS = 5 * 60 * 1000;
// Cloudflare Workers' WebCrypto rejects PBKDF2 counts above 100,000.
const PASSWORD_ITERATIONS = 100000;
const MAX_BODY_BYTES = 3_000_000;
const MAX_NOTES = 300;
const MAX_DELETIONS = 500;
const MAX_TEXT_LENGTH = 200_000;

class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers
    }
  });
}

function fail(message: string, status = 400): Response {
  return json({ error: message }, status);
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function requireSameOrigin(request: Request): void {
  if (!sameOrigin(request)) throw new ApiError("This request came from another site.", 403);
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const length = Number(request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
    throw new ApiError("That request is too large.", 413);
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new ApiError("That request is too large.", 413);
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new ApiError("That request wasn’t valid JSON.", 400);
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}

async function derivePassword(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256
  );
  return new Uint8Array(bits);
}

async function hashPassword(password: string): Promise<{ hash: string; salt: string; iterations: number }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePassword(password, salt, PASSWORD_ITERATIONS);
  return { hash: bytesToBase64(hash), salt: bytesToBase64(salt), iterations: PASSWORD_ITERATIONS };
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

async function verifyPassword(password: string, salt: string, hash: string, iterations: number): Promise<boolean> {
  try {
    const expected = base64ToBytes(hash);
    const actual = await derivePassword(password, base64ToBytes(salt), iterations);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

async function burnPasswordCheck(password: string): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await derivePassword(password, salt, PASSWORD_ITERATIONS);
}

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function validEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function cleanName(value: unknown, email: string): string {
  const raw = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (raw) return raw.slice(0, 60);
  const local = email.split("@")[0] ?? "there";
  return local.replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()).slice(0, 60) || "There";
}

function publicUser(row: UserRow): PublicUser {
  return { id: row.id, email: row.email, name: row.name, createdAt: row.created_at };
}

function cookieHeader(request: Request, token: string, maxAgeSeconds: number): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return COOKIE_NAME + "=" + token + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + maxAgeSeconds + secure;
}

function readSessionToken(request: Request): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(COOKIE_NAME + "=")) return trimmed.slice(COOKIE_NAME.length + 1);
  }
  return null;
}

async function currentSession(request: Request, env: Env): Promise<SessionContext | null> {
  const token = readSessionToken(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const row = await env.DB.prepare(
    "SELECT s.id AS session_id, s.user_id, s.last_seen, s.expires_at, s.user_agent, " +
      "u.email, u.name, u.created_at " +
      "FROM sessions s JOIN users u ON u.id = s.user_id " +
      "WHERE s.token_hash = ? AND s.expires_at > ?"
  ).bind(tokenHash, now).first<SessionRow>();
  if (!row) return null;
  if (now - row.last_seen > SESSION_REFRESH_MS) {
    await env.DB.prepare("UPDATE sessions SET last_seen = ? WHERE id = ?").bind(now, row.session_id).run();
  }
  return {
    sessionId: row.session_id,
    tokenHash,
    user: { id: row.user_id, email: row.email, name: row.name, createdAt: row.created_at },
    email: row.email,
    lastSeen: now
  };
}

async function createSession(request: Request, env: Env, userId: string): Promise<{ token: string; id: string }> {
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const id = crypto.randomUUID();
  const now = Date.now();
  const userAgent = (request.headers.get("User-Agent") ?? "").slice(0, 240);
  await env.DB.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, user_agent, created_at, last_seen, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(id, userId, tokenHash, userAgent, now, now, now + SESSION_TTL_MS).run();
  return { token, id };
}

function requireSession(session: SessionContext | null): SessionContext {
  if (!session) throw new ApiError("Please sign in to continue.", 401);
  return session;
}

function toSafeInteger(value: unknown, fallback: number): number {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.trunc(number)) : fallback;
}

function cleanString(value: unknown, maxLength: number, fallback = ""): string {
  return typeof value === "string" ? value.slice(0, maxLength) : fallback;
}

function noteFromPayload(value: unknown): ClientNote | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return null;
  const text = cleanString(input.text, MAX_TEXT_LENGTH);
  if (!text.trim()) return null;
  const now = Date.now();
  const createdAt = Math.min(toSafeInteger(input.createdAt, now), now + 86_400_000);
  const updatedAt = Math.min(toSafeInteger(input.updatedAt, createdAt), now + 86_400_000);
  return {
    id,
    title: cleanString(input.title, 300).trim() || "Untitled note",
    text,
    createdAt,
    updatedAt: Math.max(updatedAt, createdAt),
    durationSec: Math.min(toSafeInteger(input.durationSec, 0), 24 * 60 * 60),
    language: cleanString(input.language, 80, "auto"),
    model: cleanString(input.model, 120, "whisper-tiny")
  };
}

function mapNote(row: NoteRow): ClientNote {
  return {
    id: row.id,
    title: row.title,
    text: row.text,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    durationSec: row.duration_sec,
    language: row.language,
    model: row.model
  };
}

function parseDraft(row: DraftRow | null): ClientNote | null {
  if (!row) return null;
  try {
    return noteFromPayload(JSON.parse(row.payload));
  } catch {
    return null;
  }
}

async function signup(request: Request, env: Env): Promise<Response> {
  requireSameOrigin(request);
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!validEmail(email)) throw new ApiError("Enter a valid email address.", 400);
  if (password.length < 8 || password.length > 128) {
    throw new ApiError("Use a password between 8 and 128 characters.", 400);
  }
  const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>();
  if (existing) throw new ApiError("An account with this email already exists.", 409);
  const secret = await hashPassword(password);
  const user: UserRow = {
    id: crypto.randomUUID(),
    email,
    name: cleanName(body.name, email),
    password_hash: secret.hash,
    password_salt: secret.salt,
    password_iterations: secret.iterations,
    created_at: Date.now()
  };
  try {
    await env.DB.prepare(
      "INSERT INTO users (id, email, name, password_hash, password_salt, password_iterations, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(user.id, user.email, user.name, user.password_hash, user.password_salt, user.password_iterations, user.created_at).run();
  } catch {
    throw new ApiError("An account with this email already exists.", 409);
  }
  const session = await createSession(request, env, user.id);
  return json({ user: publicUser(user) }, 201, {
    "Set-Cookie": cookieHeader(request, session.token, SESSION_TTL_MS / 1000)
  });
}

async function login(request: Request, env: Env): Promise<Response> {
  requireSameOrigin(request);
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) throw new ApiError("Enter your email and password.", 400);
  const user = await env.DB.prepare(
    "SELECT id, email, name, password_hash, password_salt, password_iterations, created_at FROM users WHERE email = ?"
  ).bind(email).first<UserRow>();
  const valid = user
    ? await verifyPassword(password, user.password_salt, user.password_hash, user.password_iterations)
    : false;
  if (!user) await burnPasswordCheck(password);
  if (!user || !valid) throw new ApiError("Email or password doesn’t match.", 401);
  const session = await createSession(request, env, user.id);
  return json({ user: publicUser(user) }, 200, {
    "Set-Cookie": cookieHeader(request, session.token, SESSION_TTL_MS / 1000)
  });
}

async function logout(request: Request, env: Env): Promise<Response> {
  requireSameOrigin(request);
  const token = readSessionToken(request);
  if (token) {
    const tokenHash = await sha256Hex(token);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(request, "", 0) });
}

async function me(request: Request, env: Env): Promise<Response> {
  const session = requireSession(await currentSession(request, env));
  return json({ user: session.user, sessionId: session.sessionId });
}

async function sessions(request: Request, env: Env): Promise<Response> {
  const session = requireSession(await currentSession(request, env));
  if (request.method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT id, user_agent, created_at, last_seen, expires_at FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen DESC"
    ).bind(session.user.id, Date.now()).all<{ id: string; user_agent: string; created_at: number; last_seen: number; expires_at: number }>();
    return json({
      currentSessionId: session.sessionId,
      sessions: rows.results.map((row) => ({
        id: row.id,
        userAgent: row.user_agent,
        createdAt: row.created_at,
        lastSeen: row.last_seen,
        expiresAt: row.expires_at,
        current: row.id === session.sessionId
      }))
    });
  }
  if (request.method === "DELETE") {
    requireSameOrigin(request);
    const body = await readJson(request);
    const id = typeof body.id === "string" ? body.id : "";
    if (!id || id === session.sessionId) throw new ApiError("Choose another device to sign out.", 400);
    await env.DB.prepare("DELETE FROM sessions WHERE id = ? AND user_id = ?").bind(id, session.user.id).run();
    return json({ ok: true });
  }
  throw new ApiError("Method not allowed.", 405);
}

async function deleteAccount(request: Request, env: Env): Promise<Response> {
  requireSameOrigin(request);
  const session = requireSession(await currentSession(request, env));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM notes WHERE user_id = ?").bind(session.user.id),
    env.DB.prepare("DELETE FROM drafts WHERE user_id = ?").bind(session.user.id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(session.user.id),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(session.user.id)
  ]);
  return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(request, "", 0) });
}

async function syncGet(request: Request, env: Env, session: SessionContext): Promise<Response> {
  const notes = await env.DB.prepare(
    "SELECT id, title, text, created_at, updated_at, duration_sec, language, model, deleted_at FROM notes WHERE user_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC"
  ).bind(session.user.id).all<NoteRow>();
  const deletions = await env.DB.prepare(
    "SELECT id, deleted_at FROM notes WHERE user_id = ? AND deleted_at IS NOT NULL ORDER BY deleted_at DESC"
  ).bind(session.user.id).all<{ id: string; deleted_at: number }>();
  const draft = await env.DB.prepare("SELECT payload, updated_at FROM drafts WHERE user_id = ?").bind(session.user.id).first<DraftRow>();
  return json({
    user: session.user,
    notes: notes.results.map(mapNote),
    deletions: deletions.results.map((row) => ({ id: row.id, deletedAt: row.deleted_at })),
    draft: parseDraft(draft),
    serverTime: Date.now()
  });
}

async function sync(request: Request, env: Env): Promise<Response> {
  const session = requireSession(await currentSession(request, env));
  if (request.method === "GET") return syncGet(request, env, session);
  if (request.method !== "POST") throw new ApiError("Method not allowed.", 405);
  requireSameOrigin(request);
  const body = await readJson(request);
  const rawNotes = Array.isArray(body.notes) ? body.notes : [];
  const rawDeletions = Array.isArray(body.deletions) ? body.deletions : [];
  if (rawNotes.length > MAX_NOTES) throw new ApiError("Too many notes in one sync. Try again.", 413);
  if (rawDeletions.length > MAX_DELETIONS) throw new ApiError("Too many deletions in one sync. Try again.", 413);

  const notes = new Map<string, ClientNote>();
  for (const raw of rawNotes) {
    const note = noteFromPayload(raw);
    if (note) notes.set(note.id, note);
  }
  const deletions = new Map<string, number>();
  for (const raw of rawDeletions) {
    if (!raw || typeof raw !== "object") continue;
    const input = raw as Record<string, unknown>;
    const id = typeof input.id === "string" ? input.id.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) continue;
    const deletedAt = toSafeInteger(input.deletedAt, Date.now());
    deletions.set(id, Math.max(deletions.get(id) ?? 0, deletedAt));
  }

  const statements: D1PreparedStatement[] = [];
  for (const [id, deletedAt] of deletions) {
    statements.push(
      env.DB.prepare(
        "INSERT INTO notes (user_id, id, title, text, created_at, updated_at, duration_sec, language, model, deleted_at) " +
          "VALUES (?, ?, '', '', ?, ?, 0, '', '', ?) " +
          "ON CONFLICT(user_id, id) DO UPDATE SET deleted_at = excluded.deleted_at, updated_at = excluded.updated_at " +
          "WHERE excluded.deleted_at >= notes.updated_at"
      ).bind(session.user.id, id, deletedAt, deletedAt, deletedAt)
    );
  }
  for (const note of notes.values()) {
    statements.push(
      env.DB.prepare(
        "INSERT INTO notes (user_id, id, title, text, created_at, updated_at, duration_sec, language, model, deleted_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL) " +
          "ON CONFLICT(user_id, id) DO UPDATE SET title = excluded.title, text = excluded.text, " +
          "created_at = MIN(notes.created_at, excluded.created_at), updated_at = excluded.updated_at, " +
          "duration_sec = excluded.duration_sec, language = excluded.language, model = excluded.model, deleted_at = NULL " +
          "WHERE excluded.updated_at > notes.updated_at " +
          "OR (notes.deleted_at IS NOT NULL AND excluded.updated_at >= notes.deleted_at)"
      ).bind(
        session.user.id, note.id, note.title, note.text, note.createdAt, note.updatedAt,
        note.durationSec, note.language, note.model
      )
    );
  }

  const incomingDraft = body.draft ? noteFromPayload(body.draft) : null;
  if (incomingDraft) {
    statements.push(
      env.DB.prepare(
        "INSERT INTO drafts (user_id, payload, updated_at) VALUES (?, ?, ?) " +
          "ON CONFLICT(user_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at " +
          "WHERE excluded.updated_at > drafts.updated_at"
      ).bind(session.user.id, JSON.stringify(incomingDraft), incomingDraft.updatedAt)
    );
  }

  for (let index = 0; index < statements.length; index += 50) {
    await env.DB.batch(statements.slice(index, index + 50));
  }
  return syncGet(request, env, session);
}

export async function handleApi(request: Request, env: Env): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/api";
  try {
    if (path === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "talk2me-sync", time: Date.now() });
    }
    if (path === "/api/auth/signup" && request.method === "POST") return await signup(request, env);
    if (path === "/api/auth/login" && request.method === "POST") return await login(request, env);
    if (path === "/api/auth/logout" && request.method === "POST") return await logout(request, env);
    if (path === "/api/auth/me" && request.method === "GET") return await me(request, env);
    if (path === "/api/auth/sessions") return await sessions(request, env);
    if (path === "/api/auth/account" && request.method === "DELETE") return await deleteAccount(request, env);
    if (path === "/api/sync") return await sync(request, env);
    throw new ApiError("Not found.", 404);
  } catch (error) {
    if (error instanceof ApiError) return fail(error.message, error.status);
    console.error("Talk2Me API error", error);
    return fail("Something went wrong. Please try again.", 500);
  }
}
