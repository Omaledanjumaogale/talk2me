<script lang="ts">
  import { Clipboard, Keyboard, Maximize2, Mic, Minimize2, PictureInPicture2, Square } from "lucide-svelte";
  import type { EngineStatus, RecordPhase } from "$lib/types";
  import { formatDuration } from "$lib/audio";
  import Waveform from "./Waveform.svelte";
  import LogoMark from "./LogoMark.svelte";

  let {
    open = false,
    inPip = false,
    phase,
    level = 0,
    elapsed = 0,
    text = "",
    engine,
    nativeTyping = false,
    onToggleOpen,
    onToggleRecord,
    onCopy,
    onType,
    onPopout,
    onOpenStudio
  } = $props();

  let recording = $derived(phase === "recording");
  let busy = $derived(phase === "requesting" || phase === "processing");
  let preview = $derived(text.trim());
</script>

{#if !inPip && !open}
  <button class={`widget-bubble ${recording ? "is-recording" : ""}`} onclick={onToggleOpen} aria-label="Open quick capture">
    <span class="widget-bubble-ring"></span>
    <span class="widget-bubble-inner">
      {#if recording}<Waveform level={level} active compact bars={7} />{:else}<LogoMark size={32} />{/if}
    </span>
    <span class="widget-bubble-label">Quick capture</span>
  </button>
{:else}
  <section class={`widget-panel ${inPip ? "in-pip" : ""}`} aria-label="Quick capture widget">
    <header class="widget-head">
      <span class="widget-brand">
        <LogoMark size={28} />
        <span><strong>Quick capture</strong><small>Talk2Me</small></span>
      </span>
      <span class="widget-head-actions">
        {#if !inPip}
          <button class="widget-icon-button" onclick={onPopout} title="Pop out as a floating widget" aria-label="Pop out as a floating widget">
            <PictureInPicture2 size={16} />
          </button>
          <button class="widget-icon-button" onclick={onToggleOpen} title="Minimize" aria-label="Minimize quick capture">
            <Minimize2 size={16} />
          </button>
        {:else}
          <span class="widget-live-chip"><span class="status-dot is-live"></span> floating</span>
        {/if}
      </span>
    </header>

    <div class="widget-stage">
      <button
        class={`widget-record ${recording ? "is-recording" : ""}`}
        onclick={onToggleRecord}
        disabled={busy}
        aria-label={recording ? "Stop recording" : "Start recording"}
      >
        {#if recording}<Square size={18} fill="currentColor" />{:else}<Mic size={20} />{/if}
      </button>
      <div class="widget-timer">
        <strong>{formatDuration(elapsed)}</strong>
        <span>{recording ? "listening" : busy ? "thinking" : "ready"}</span>
      </div>
      <div class={`widget-wave ${recording ? "is-live" : ""}`}>
        <Waveform level={level} active={recording} compact bars={12} />
      </div>
    </div>

    {#if busy}
      <div class="widget-progress"><span style={`width: ${Math.max(6, engine.progress)}%`}></span></div>
    {/if}

    <div class="widget-transcript">
      {#if preview}
        <p>{preview.length > 260 ? `${preview.slice(0, 260)}…` : preview}</p>
      {:else}
        <span class="widget-placeholder">
          {recording ? "Speak — your words will land here." : "Your latest words appear here, ready to send."}
        </span>
      {/if}
    </div>

    <div class="widget-actions">
      <button onclick={onCopy} disabled={!preview} title="Copy"><Clipboard size={15} /><span>Copy</span></button>
      <button onclick={onType} disabled={!preview} title={nativeTyping ? "Type into the app you’re using" : "Copy to clipboard, then paste anywhere"} aria-label={nativeTyping ? "Type transcript into the app you’re using" : "Copy transcript to clipboard"}>
        <Keyboard size={15} /><span>{nativeTyping ? "Type" : "Paste"}</span>
      </button>
      <button onclick={onOpenStudio} title="Open full studio"><Maximize2 size={15} /><span>Studio</span></button>
    </div>

    <footer class="widget-foot">
      <span><span class="status-dot is-live"></span> On-device</span>
      <span class="widget-brand-line"><LogoMark size={13} /> talk2me</span>
    </footer>
  </section>
{/if}
