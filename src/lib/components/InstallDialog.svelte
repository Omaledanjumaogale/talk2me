<script lang="ts">
  import { Check, Download, MoreVertical, PlusSquare, Share, Smartphone, X } from "lucide-svelte";
  let {
    open = false,
    installed = false,
    canPrompt = false,
    isIOS = false,
    onClose,
    onInstall
  } = $props();
</script>

{#if open}
  <div class="modal-backdrop" role="presentation" onmousedown={onClose}>
    <div class="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-title" tabindex="-1" onmousedown={(event) => event.stopPropagation()}>
      <button class="modal-close" onclick={onClose} aria-label="Close"><X size={18} /></button>
      <div class="install-hero">
        <div class="install-app-icon">
          <img src="/logo-mark.svg" alt="" width="84" height="84" />
          <span class="install-badge"><Download size={12} /></span>
        </div>
        <span class="eyebrow">Install Talk2Me</span>
        <h2 id="install-title">{installed ? "You’re all set." : "Your studio, one tap away."}</h2>
        <p>
          {installed
            ? "Talk2Me is already installed. Open it from your home screen, dock, or app launcher."
            : "Install for a full-screen, offline voice studio with its own icon — no app store required."}
        </p>
      </div>

      {#if installed}
        <div class="install-success"><Check size={18} /> Installed and ready</div>
      {:else if canPrompt}
        <button class="button button-primary install-main-button" onclick={onInstall}>
          <Download size={17} /> Install Talk2Me
        </button>
      {:else if isIOS}
        <div class="install-steps">
          <div><span>1</span><p>Tap the <strong>Share</strong> button in Safari <Share size={15} class="inline-icon" /></p></div>
          <div><span>2</span><p>Scroll and choose <strong>Add to Home Screen</strong> <PlusSquare size={15} class="inline-icon" /></p></div>
          <div><span>3</span><p>Tap <strong>Add</strong> — the Talk2Me icon appears on your home screen.</p></div>
        </div>
      {:else}
        <div class="install-steps">
          <div><span>1</span><p>Open Talk2Me in Chrome, Edge, or Brave.</p></div>
          <div><span>2</span><p>Open the browser menu <MoreVertical size={15} class="inline-icon" /> and choose <strong>Install Talk2Me</strong>.</p></div>
          <div><span>3</span><p>Launch it like any desktop app — your notes and model stay available offline.</p></div>
        </div>
      {/if}

      <div class="install-note">
        <Smartphone size={16} />
        <span>Available on Android, iPhone, iPad, Windows, macOS, and Linux through your browser.</span>
      </div>
    </div>
  </div>
{/if}
