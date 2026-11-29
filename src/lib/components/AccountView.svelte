<script lang="ts">
  import {
    ArrowRight, Check, Cloud, Laptop, LogOut, RefreshCw, ShieldCheck, Smartphone,
    Sparkles, Trash2, Wifi, WifiOff
  } from "lucide-svelte";
  import type { CloudSession, CloudUser } from "$lib/cloud";
  import type { Note, SyncState } from "$lib/types";
  import { wordCountFor } from "$lib/sync";

  type AuthMode = "login" | "signup";

  let {
    user = null,
    authReady = false,
    sessions = [],
    notes = [],
    syncState = "local",
    syncError = null,
    lastSyncedAt = null,
    onOpenAuth,
    onSync,
    onLogout,
    onDeleteAccount,
    onRevokeSession,
    onRefreshSessions
  }: {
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
  } = $props();

  const syncLabel: Record<SyncState, string> = {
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

  let connectedDevices = $derived(Math.max(1, sessions.length));
  let words = $derived(user ? wordCountFor(notes) : 0);
  let devices = $derived(sessions.slice(0, 6));
</script>

{#if !authReady}
  <section class="view account-view">
    <div class="account-loading">
      <span class="account-spinner"></span>
      <p>Checking your session…</p>
    </div>
  </section>
{:else if !user}
  <section class="view account-view">
    <div class="account-guest">
      <div class="account-guest-copy">
        <span class="account-eyebrow"><Cloud size={15} /> Talk2Me cloud</span>
        <h1>One studio. <em>Every device.</em></h1>
        <p class="account-guest-lede">
          Keep every saved transcript within reach — on your phone, your laptop, or any
          browser. Sign in once and your words follow you.
        </p>
        <div class="account-guest-actions">
          <button class="button button-primary" onclick={() => onOpenAuth("signup")}>Create your account <ArrowRight size={17} /></button>
          <button class="button button-ghost" onclick={() => onOpenAuth("login")}>I already have one</button>
        </div>
        <div class="account-benefits">
          <span><Check size={15} /> Saved notes, synced</span>
          <span><Check size={15} /> Pick up any draft</span>
          <span><Check size={15} /> Manage every device</span>
        </div>
        <p class="account-guest-privacy"><ShieldCheck size={15} /> Audio never leaves your device. Sync is only for text.</p>
      </div>

      <div class="account-art" aria-hidden="true">
        <span class="account-art-ring ring-a"></span>
        <span class="account-art-ring ring-b"></span>
        <div class="account-art-cloud"><Cloud size={46} strokeWidth={1.5} /></div>
        <div class="account-float-card float-a">
          <span class="float-icon"><Sparkles size={14} /></span>
          <span><strong>Morning pages</strong><small>Synced just now</small></span>
        </div>
        <div class="account-float-card float-b">
          <span class="float-icon mint"><Wifi size={14} /></span>
          <span><strong>Phone + laptop</strong><small>2 devices connected</small></span>
        </div>
        <div class="account-float-card float-c">
          <span class="float-icon butter"><ShieldCheck size={14} /></span>
          <span><strong>Audio stays local</strong><small>Only words sync</small></span>
        </div>
      </div>
    </div>

    <div class="account-guest-strip">
      <div><strong>Local-first, always.</strong><span>Talk2Me works fully offline without an account.</span></div>
      <div><strong>Yours to leave.</strong><span>Sign out any time. Your device keeps its notes.</span></div>
      <div><strong>Built for every screen.</strong><span>Install on mobile and desktop, then stay in sync.</span></div>
    </div>
  </section>
{:else}
  <section class="view account-view">
    <header class="account-header">
      <div class="account-identity">
        <span class="account-avatar large">{initialOf(user.name, user.email)}</span>
        <div>
          <span class="account-eyebrow">Your Talk2Me account</span>
          <h1>Hello, {firstName(user.name, user.email)}.</h1>
          <p>{user.email}</p>
        </div>
      </div>
      <div class="account-header-actions">
        <span class={`sync-pill sync-${syncState}`}><span class="sync-pill-dot"></span>{syncLabel[syncState]}</span>
        <button class="button button-primary" onclick={onSync} disabled={syncState === "syncing"}>
          <RefreshCw size={16} class={syncState === "syncing" ? "is-spinning" : ""} />
          {syncState === "syncing" ? "Syncing…" : "Sync now"}
        </button>
      </div>
    </header>

    <div class="account-stats">
      <article class="account-stat">
        <span class="account-stat-icon coral"><Cloud size={18} /></span>
        <strong>{notes.length}</strong>
        <span>Saved notes</span>
      </article>
      <article class="account-stat">
        <span class="account-stat-icon iris"><Sparkles size={18} /></span>
        <strong>{words.toLocaleString()}</strong>
        <span>Words captured</span>
      </article>
      <article class="account-stat">
        <span class="account-stat-icon mint"><Laptop size={18} /></span>
        <strong>{connectedDevices}</strong>
        <span>{connectedDevices === 1 ? "Device connected" : "Devices connected"}</span>
      </article>
      <article class="account-stat">
        <span class="account-stat-icon butter"><RefreshCw size={18} /></span>
        <strong>{relativeTime(lastSyncedAt)}</strong>
        <span>Last sync</span>
      </article>
    </div>

    <div class="account-grid">
      <section class="account-card account-sync-card">
        <div class="account-card-head">
          <span class="account-card-icon"><Cloud size={20} /></span>
          <div><h2>Cloud sync</h2><p>A quiet copy of your text, wherever you work.</p></div>
          <span class={`sync-pill small sync-${syncState}`}><span class="sync-pill-dot"></span>{syncLabel[syncState]}</span>
        </div>
        <div class="account-sync-visual">
          <span class="sync-node"><Smartphone size={18} /></span>
          <span class="sync-line"></span>
          <span class="sync-node central"><Cloud size={21} /></span>
          <span class="sync-line"></span>
          <span class="sync-node"><Laptop size={18} /></span>
        </div>
        <p class="account-card-copy">
          {syncState === "offline"
            ? "You’re offline. New notes stay safely on this device and join the cloud when you reconnect."
            : "Your saved notes and current draft travel together. Audio is never uploaded — only the words you choose to keep."}
        </p>
        {#if syncError}<p class="account-inline-error" role="status">{syncError}</p>{/if}
        <div class="account-sync-foot">
          <span><WifiOff size={15} /> {lastSyncedAt ? "Last synced " + relativeTime(lastSyncedAt) : "Waiting for first sync"}</span>
          <button class="text-button" onclick={onSync} disabled={syncState === "syncing"}>Sync now <ArrowRight size={15} /></button>
        </div>
      </section>

      <section class="account-card account-devices-card">
        <div class="account-card-head">
          <span class="account-card-icon iris"><Laptop size={20} /></span>
          <div><h2>Your devices</h2><p>Every place your studio is signed in.</p></div>
          <button class="icon-button subtle" onclick={onRefreshSessions} aria-label="Refresh connected devices"><RefreshCw size={16} /></button>
        </div>
        <div class="device-list">
          {#if devices.length === 0}<p class="account-empty-devices">Loading your devices…</p>{/if}
          {#each devices as device (device.id)}
            <div class="device-row">
              <span class="device-icon">{#if isMobileDevice(device.userAgent)}<Smartphone size={18} />{:else}<Laptop size={18} />{/if}</span>
              <div class="device-copy">
                <strong>
                  {deviceName(device.userAgent)}
                  {#if device.current}<span class="current-device">This device</span>{/if}
                </strong>
                <small>Active {relativeTime(device.lastSeen)}</small>
              </div>
              {#if !device.current}<button class="device-revoke" onclick={() => onRevokeSession(device.id)}>Sign out</button>{/if}
            </div>
          {/each}
        </div>
        <p class="account-card-note">On a shared computer? Sign out other devices before you go.</p>
      </section>

      <section class="account-card account-privacy-card">
        <div class="account-card-head">
          <span class="account-card-icon mint"><ShieldCheck size={20} /></span>
          <div><h2>Private by design</h2><p>The parts that matter stay close.</p></div>
        </div>
        <ul class="account-privacy-list">
          <li><Check size={15} /> Audio is processed and kept on this device.</li>
          <li><Check size={15} /> Only text notes and drafts sync to your account.</li>
          <li><Check size={15} /> Passwords are salted and hashed, never stored in plain text.</li>
          <li><Check size={15} /> Sign out with one tap; local notes remain yours.</li>
        </ul>
        <div class="account-account-row">
          <span><strong>{user.name}</strong><small>Member since {memberSince(user.createdAt)}</small></span>
          <a class="text-link" href="/privacy" target="_blank" rel="noreferrer">Privacy <ArrowRight size={14} /></a>
        </div>
        <div class="account-danger-row">
          <button class="button button-quiet danger" onclick={onLogout}><LogOut size={16} /> Sign out</button>
          <button class="text-danger" onclick={onDeleteAccount}><Trash2 size={15} /> Delete my account</button>
        </div>
      </section>
    </div>
  </section>
{/if}
