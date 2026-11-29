<script lang="ts">
  import { Cloud, Download, Menu, Monitor, Moon, Sparkles, Sun } from "lucide-svelte";
  import type { CloudUser } from "$lib/cloud";
  import type { SyncState, ThemeMode, View } from "$lib/types";
  import LogoMark from "./LogoMark.svelte";

  let {
    view,
    theme,
    installed = false,
    user = null,
    syncState = "local",
    onMenu,
    onTheme,
    onInstall,
    onAccount
  }: {
    view: View;
    theme: ThemeMode;
    installed: boolean;
    user: CloudUser | null;
    syncState: SyncState;
    onMenu: () => void;
    onTheme: () => void;
    onInstall: () => void;
    onAccount: () => void;
  } = $props();

  const titles: Record<View, { eyebrow: string; title: string }> = {
    studio: { eyebrow: "Voice studio", title: "Make words happen" },
    library: { eyebrow: "Your archive", title: "Every word, kept" },
    account: { eyebrow: "Your account", title: "One studio, everywhere" },
    settings: { eyebrow: "Make it yours", title: "Studio settings" }
  };
  const syncCopy: Record<SyncState, string> = {
    local: "Local only",
    syncing: "Syncing…",
    synced: "Synced",
    offline: "Offline",
    error: "Sync issue"
  };
  function shortName(current: CloudUser): string {
    return current.name.trim().split(/\s+/)[0] || current.email.split("@")[0] || "Account";
  }
</script>

<header class="topbar">
  <div class="topbar-brand">
    <button class="icon-button mobile-menu" onclick={onMenu} aria-label="Open menu"><Menu size={20} /></button>
    <LogoMark size={30} />
    <div>
      <span class="topbar-eyebrow">{titles[view].eyebrow}</span>
      <span class="topbar-title">{titles[view].title}</span>
    </div>
  </div>

  <div class="topbar-actions">
    <span class="topbar-privacy"><Sparkles size={13} /><span>On-device</span></span>
    <button class={`account-chip ${user ? "is-user " : ""}sync-${syncState}`} onclick={onAccount} aria-label={user ? "Open account and sync dashboard" : "Sign in to sync across devices"}>
      <span class="account-chip-avatar">
        {#if user}{(user.name.trim() || user.email).slice(0, 1).toUpperCase()}{:else}<Cloud size={16} />{/if}
        <span class="account-chip-dot"></span>
      </span>
      <span class="account-chip-copy">
        <strong>{user ? shortName(user) : "Sign in"}</strong>
        <small>{user ? syncCopy[syncState] : "Sync devices"}</small>
      </span>
    </button>
    <button class="icon-button" onclick={onTheme} aria-label="Change theme">
      {#if theme === "dark"}<Moon size={18} />{:else if theme === "light"}<Sun size={18} />{:else}<Monitor size={18} />{/if}
    </button>
    {#if !installed}
      <button class="button button-ghost topbar-install" onclick={onInstall}><Download size={16} /><span>Install app</span></button>
    {/if}
  </div>
</header>
