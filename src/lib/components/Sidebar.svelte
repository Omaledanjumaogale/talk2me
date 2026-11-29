<script lang="ts">
  import { AudioLines, Cloud, Download, LibraryBig, SlidersHorizontal, Sparkles } from "lucide-svelte";
  import type { SyncState, View } from "$lib/types";
  import Logo from "./Logo.svelte";

  let {
    view,
    onNavigate,
    noteCount = 0,
    engineReady = false,
    installed = false,
    signedIn = false,
    syncState = "local",
    onInstall,
    mobileOpen = false,
    onClose
  }: {
    view: View;
    onNavigate: (view: View) => void;
    noteCount: number;
    engineReady: boolean;
    installed: boolean;
    signedIn: boolean;
    syncState: SyncState;
    onInstall: () => void;
    mobileOpen?: boolean;
    onClose: () => void;
  } = $props();

  const nav = [
    { id: "studio" as const, label: "Studio", icon: AudioLines, hint: "Dictate" },
    { id: "library" as const, label: "Library", icon: LibraryBig, hint: "Notes" },
    { id: "account" as const, label: "Account", icon: Cloud, hint: "Sync" },
    { id: "settings" as const, label: "Settings", icon: SlidersHorizontal, hint: "Tune" }
  ];
</script>

<aside class={`sidebar ${mobileOpen ? "is-open" : ""}`}>
  <button class="sidebar-close" onclick={onClose} aria-label="Close menu">×</button>
  <button class="sidebar-brand" onclick={() => onNavigate("studio")} aria-label="Talk2Me home">
    <Logo size={42} />
    <span class="brand-tag">VOICE STUDIO</span>
  </button>

  <nav class="sidebar-nav" aria-label="Main navigation">
    <span class="nav-label">Workspace</span>
    {#each nav as { id, label, icon: Icon, hint }}
      <button class={`nav-item ${view === id ? "is-active" : ""}`} onclick={() => onNavigate(id)} aria-current={view === id ? "page" : undefined}>
        <span class="nav-icon"><Icon size={19} strokeWidth={1.8} /></span>
        <span class="nav-copy"><span>{label}</span><small>{hint}</small></span>
        {#if id === "library" && noteCount > 0}<span class="nav-badge">{noteCount}</span>{/if}
        {#if id === "account" && signedIn}<span class={`nav-sync-dot sync-${syncState}`}></span>{/if}
        {#if view === id}<span class="nav-active-dot"></span>{/if}
      </button>
    {/each}
  </nav>

  <div class="sidebar-spacer"></div>

  <div class="offline-card">
    <span class="offline-orbit"><Sparkles size={17} /></span>
    <div>
      <strong>{engineReady ? "Engine ready" : "Private by design"}</strong>
      <p>{engineReady ? "Your voice model is cached for offline." : "Audio never leaves this device."}</p>
    </div>
    <span class={`status-dot ${engineReady ? "is-live" : ""}`}></span>
  </div>

  {#if !installed}
    <button class="install-card" onclick={onInstall}>
      <span class="install-icon"><Download size={18} /></span>
      <span><strong>Install Talk2Me</strong><small>Desktop & mobile app</small></span>
      <span class="install-arrow">↗</span>
    </button>
  {/if}

  <div class="sidebar-foot">
    <span class="privacy-seal">Audio on-device</span>
    <span class="version">v1.2</span>
  </div>
</aside>
