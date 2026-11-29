<script lang="ts">
  import { AudioLines, Cloud, LibraryBig, SlidersHorizontal } from "lucide-svelte";
  import type { SyncState, View } from "$lib/types";
  let { view, onNavigate, signedIn = false, syncState = "local" }: {
    view: View;
    onNavigate: (view: View) => void;
    signedIn: boolean;
    syncState: SyncState;
  } = $props();
</script>

<nav class="mobile-nav" aria-label="Mobile navigation">
  <button class={view === "studio" ? "is-active" : ""} onclick={() => onNavigate("studio")}><AudioLines size={21} /><span>Studio</span></button>
  <button class={view === "library" ? "is-active" : ""} onclick={() => onNavigate("library")}><LibraryBig size={21} /><span>Library</span></button>
  <button class="mobile-nav-record" onclick={() => onNavigate("studio")} aria-label="Record"><span class="mobile-rec-dot"></span></button>
  <button class={view === "account" ? "is-active" : ""} onclick={() => onNavigate("account")}>
    <span class="mobile-account-icon"><Cloud size={21} />{#if signedIn}<span class={`mobile-sync-dot sync-${syncState}`}></span>{/if}</span>
    <span>Account</span>
  </button>
  <button class={view === "settings" ? "is-active" : ""} onclick={() => onNavigate("settings")}><SlidersHorizontal size={21} /><span>Settings</span></button>
</nav>
