import {
  ArrowRight,
  Check,
  Cloud,
  CloudOff,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Wifi,
  WifiOff
} from "lucide-react";
import type { CloudSession, CloudUser } from "../lib/cloud";
import type { Note, SyncState } from "../lib/types";
import { wordCountFor } from "../lib/sync";
import type { AuthMode } from "../hooks/useCloudSync";

interface AccountViewProps {
  user: CloudUser | null;
  authReady: boolean;
  sessions: CloudSession[];
  notes: Note[];
  syncState: SyncState;
  syncError: string | null;
  lastSyncedAt: number | null;
  onOpenAuth: (mode: AuthMode) => void;
  onSync: () => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
  onRevokeSession: (id: string) => void;
  onRefreshSessions: () => void;
}

const SYNC_LABEL: Record<SyncState, string> = {
  local: "Local only",
  syncing: "Syncing…",
  synced: "Synced",
  offline: "Offline",
  error: "Needs attention"
};

function initialOf(name: string, email: string): string {
  return (name.trim() || email).slice(0, 1).toUpperCase();
}

function firstName(name: string, email: string): string {
  return name.trim().split(/\s+/)[0] || email.split("@")[0] || "there";
}

function relativeTime(timestamp: number | null): string {
  if (!timestamp) return "Not yet";
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 45) return "just now";
  if (seconds < 90) return "1 min ago";
  if (seconds < 3600) return Math.round(seconds / 60) + " min ago";
  if (seconds < 7200) return "1 hour ago";
  if (seconds < 86400) return Math.round(seconds / 3600) + " hours ago";
  if (seconds < 172800) return "Yesterday";
  return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function memberSince(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function deviceName(userAgent: string): string {
  const ua = userAgent || "";
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? "Android phone" : "Android tablet";
  if (/Macintosh|Mac OS X/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "Windows PC";
  if (/CrOS/i.test(ua)) return "Chromebook";
  if (/Linux/i.test(ua)) return "Linux computer";
  return "Web browser";
}

function isMobileDevice(userAgent: string): boolean {
  return /iPhone|iPad|Android|Mobile/i.test(userAgent);
}

export function AccountView({
  user,
  authReady,
  sessions,
  notes,
  syncState,
  syncError,
  lastSyncedAt,
  onOpenAuth,
  onSync,
  onLogout,
  onDeleteAccount,
  onRevokeSession,
  onRefreshSessions
}: AccountViewProps) {
  if (!authReady) {
    return (
      <section className="view account-view">
        <div className="account-loading">
          <span className="account-spinner" />
          <p>Checking your session…</p>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="view account-view">
        <div className="account-guest">
          <div className="account-guest-copy">
            <span className="account-eyebrow"><Cloud size={15} /> Talk2Me cloud</span>
            <h1>One studio. <em>Every device.</em></h1>
            <p className="account-guest-lede">
              Keep every saved transcript within reach — on your phone, your laptop, or any
              browser. Sign in once and your words follow you.
            </p>
            <div className="account-guest-actions">
              <button className="button button-primary" onClick={() => onOpenAuth("signup")}>
                Create your account <ArrowRight size={17} />
              </button>
              <button className="button button-ghost" onClick={() => onOpenAuth("login")}>
                I already have one
              </button>
            </div>
            <div className="account-benefits">
              <span><Check size={15} /> Saved notes, synced</span>
              <span><Check size={15} /> Pick up any draft</span>
              <span><Check size={15} /> Manage every device</span>
            </div>
            <p className="account-guest-privacy">
              <ShieldCheck size={15} /> Audio never leaves your device. Sync is only for text.
            </p>
          </div>

          <div className="account-art" aria-hidden="true">
            <span className="account-art-ring ring-a" />
            <span className="account-art-ring ring-b" />
            <div className="account-art-cloud"><Cloud size={46} strokeWidth={1.5} /></div>
            <div className="account-float-card float-a">
              <span className="float-icon"><Sparkles size={14} /></span>
              <span><strong>Morning pages</strong><small>Synced just now</small></span>
            </div>
            <div className="account-float-card float-b">
              <span className="float-icon mint"><Wifi size={14} /></span>
              <span><strong>Phone + laptop</strong><small>2 devices connected</small></span>
            </div>
            <div className="account-float-card float-c">
              <span className="float-icon butter"><ShieldCheck size={14} /></span>
              <span><strong>Audio stays local</strong><small>Only words sync</small></span>
            </div>
          </div>
        </div>

        <div className="account-guest-strip">
          <div><strong>Local-first, always.</strong><span>Talk2Me works fully offline without an account.</span></div>
          <div><strong>Yours to leave.</strong><span>Sign out any time. Your device keeps its notes.</span></div>
          <div><strong>Built for every screen.</strong><span>Install on mobile and desktop, then stay in sync.</span></div>
        </div>
      </section>
    );
  }

  const connectedDevices = Math.max(1, sessions.length);
  const words = wordCountFor(notes);
  const firstNameValue = firstName(user.name, user.email);
  const devices = sessions.slice(0, 6);

  return (
    <section className="view account-view">
      <header className="account-header">
        <div className="account-identity">
          <span className="account-avatar large">{initialOf(user.name, user.email)}</span>
          <div>
            <span className="account-eyebrow">Your Talk2Me account</span>
            <h1>Hello, {firstNameValue}.</h1>
            <p>{user.email}</p>
          </div>
        </div>
        <div className="account-header-actions">
          <span className={"sync-pill sync-" + syncState}>
            <span className="sync-pill-dot" />
            {SYNC_LABEL[syncState]}
          </span>
          <button className="button button-primary" onClick={onSync} disabled={syncState === "syncing"}>
            <RefreshCw size={16} className={syncState === "syncing" ? "is-spinning" : ""} />
            {syncState === "syncing" ? "Syncing…" : "Sync now"}
          </button>
        </div>
      </header>

      <div className="account-stats">
        <article className="account-stat">
          <span className="account-stat-icon coral"><Cloud size={18} /></span>
          <strong>{notes.length}</strong>
          <span>Saved notes</span>
        </article>
        <article className="account-stat">
          <span className="account-stat-icon iris"><Sparkles size={18} /></span>
          <strong>{words.toLocaleString()}</strong>
          <span>Words captured</span>
        </article>
        <article className="account-stat">
          <span className="account-stat-icon mint"><Laptop size={18} /></span>
          <strong>{connectedDevices}</strong>
          <span>{connectedDevices === 1 ? "Device connected" : "Devices connected"}</span>
        </article>
        <article className="account-stat">
          <span className="account-stat-icon butter"><RefreshCw size={18} /></span>
          <strong>{relativeTime(lastSyncedAt)}</strong>
          <span>Last sync</span>
        </article>
      </div>

      <div className="account-grid">
        <section className="account-card account-sync-card">
          <div className="account-card-head">
            <span className="account-card-icon"><Cloud size={20} /></span>
            <div><h2>Cloud sync</h2><p>A quiet copy of your text, wherever you work.</p></div>
            <span className={"sync-pill small sync-" + syncState}><span className="sync-pill-dot" />{SYNC_LABEL[syncState]}</span>
          </div>
          <div className="account-sync-visual">
            <span className="sync-node"><Smartphone size={18} /></span>
            <span className="sync-line" />
            <span className="sync-node central"><Cloud size={21} /></span>
            <span className="sync-line" />
            <span className="sync-node"><Laptop size={18} /></span>
          </div>
          <p className="account-card-copy">
            {syncState === "offline"
              ? "You’re offline. New notes stay safely on this device and join the cloud when you reconnect."
              : "Your saved notes and current draft travel together. Audio is never uploaded — only the words you choose to keep."}
          </p>
          {syncError && <p className="account-inline-error" role="status">{syncError}</p>}
          <div className="account-sync-foot">
            <span><WifiOff size={15} /> {lastSyncedAt ? "Last synced " + relativeTime(lastSyncedAt) : "Waiting for first sync"}</span>
            <button className="text-button" onClick={onSync} disabled={syncState === "syncing"}>Sync now <ArrowRight size={15} /></button>
          </div>
        </section>

        <section className="account-card account-devices-card">
          <div className="account-card-head">
            <span className="account-card-icon iris"><Laptop size={20} /></span>
            <div><h2>Your devices</h2><p>Every place your studio is signed in.</p></div>
            <button className="icon-button subtle" onClick={onRefreshSessions} aria-label="Refresh connected devices">
              <RefreshCw size={16} />
            </button>
          </div>
          <div className="device-list">
            {devices.length === 0 && <p className="account-empty-devices">Loading your devices…</p>}
            {devices.map((device) => (
              <div className="device-row" key={device.id}>
                <span className="device-icon">
                  {isMobileDevice(device.userAgent) ? <Smartphone size={18} /> : <Laptop size={18} />}
                </span>
                <div className="device-copy">
                  <strong>
                    {deviceName(device.userAgent)}
                    {device.current && <span className="current-device">This device</span>}
                  </strong>
                  <small>Active {relativeTime(device.lastSeen)}</small>
                </div>
                {!device.current && (
                  <button className="device-revoke" onClick={() => onRevokeSession(device.id)}>
                    Sign out
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="account-card-note">On a shared computer? Sign out other devices before you go.</p>
        </section>

        <section className="account-card account-privacy-card">
          <div className="account-card-head">
            <span className="account-card-icon mint"><ShieldCheck size={20} /></span>
            <div><h2>Private by design</h2><p>The parts that matter stay close.</p></div>
          </div>
          <ul className="account-privacy-list">
            <li><Check size={15} /> Audio is processed and kept on this device.</li>
            <li><Check size={15} /> Only text notes and drafts sync to your account.</li>
            <li><Check size={15} /> Passwords are salted and hashed, never stored in plain text.</li>
            <li><Check size={15} /> Sign out with one tap; local notes remain yours.</li>
          </ul>
          <div className="account-account-row">
            <span><strong>{user.name}</strong><small>Member since {memberSince(user.createdAt)}</small></span>
            <a className="text-link" href="/privacy" target="_blank" rel="noreferrer">Privacy <ArrowRight size={14} /></a>
          </div>
          <div className="account-danger-row">
            <button className="button button-quiet danger" onClick={onLogout}><LogOut size={16} /> Sign out</button>
            <button className="text-danger" onClick={onDeleteAccount}><Trash2 size={15} /> Delete my account</button>
          </div>
        </section>
      </div>
    </section>
  );
}
