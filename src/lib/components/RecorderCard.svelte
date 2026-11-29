<script lang="ts">
  import { AudioLines, CircleAlert, Cpu, LoaderCircle, Mic, Square, Upload, WandSparkles } from "lucide-svelte";
  import type { EngineStatus, RecordPhase } from "$lib/types";
  import { formatDuration } from "$lib/audio";
  import Waveform from "./Waveform.svelte";

  let {
    phase,
    level = 0,
    elapsed = 0,
    engine,
    modelName,
    languageLabel,
    onToggle,
    onUpload,
    onPrepare,
    onOpenSettings
  }: {
    phase: RecordPhase;
    level: number;
    elapsed: number;
    engine: EngineStatus;
    modelName: string;
    languageLabel: string;
    onToggle: () => void;
    onUpload: (file: File) => void;
    onPrepare: () => void;
    onOpenSettings: () => void;
  } = $props();

  let fileInput: HTMLInputElement | undefined = $state();
  let isRecording = $derived(phase === "recording");
  let isBusy = $derived(phase === "requesting" || phase === "processing");
  let hasError = $derived(phase === "error");
  let title = $derived(
    hasError ? "That didn’t quite work"
      : isRecording ? "I’m listening…"
      : phase === "requesting" ? "Opening your mic…"
      : phase === "processing" ? "Turning voice into text…"
      : phase === "done" ? "Beautifully said"
      : "Tap the mic and speak"
  );
  let subtitle = $derived(
    hasError ? engine.error || "Check your microphone permission and try again."
      : isRecording ? "Take your time. Tap again when you’re finished."
      : phase === "processing" ? engine.detail || "Running entirely on your device."
      : phase === "done" ? "Your words are in the transcript, ready to edit or send."
      : "Record a thought, a meeting note, or a message. Nothing is uploaded."
  );

  function pickFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (file) onUpload(file);
    input.value = "";
  }
</script>

<section class={`recorder-card phase-${phase}`} aria-label="Voice recorder">
  <div class="card-topline">
    <span class="eyebrow"><AudioLines size={14} /> Live dictation</span>
    <span class="card-status"><span class={`status-dot ${isRecording ? "is-live is-pulsing" : ""}`}></span>{isRecording ? "Recording" : "Ready"}</span>
  </div>

  <div class="recorder-stage">
    <div class="recorder-halo" aria-hidden="true"></div>
    <div class="recorder-orbit orbit-one" aria-hidden="true"></div>
    <div class="recorder-orbit orbit-two" aria-hidden="true"></div>
    <button class={`record-button ${isRecording ? "is-recording" : ""} ${isBusy ? "is-busy" : ""}`} onclick={onToggle} disabled={isBusy} aria-label={isRecording ? "Stop recording" : "Start recording"}>
      <span class="record-button-sheen" aria-hidden="true"></span>
      {#if isBusy}<LoaderCircle size={34} class="spin" />{:else if isRecording}<Square size={30} fill="currentColor" strokeWidth={0} />{:else}<Mic size={36} strokeWidth={1.65} />{/if}
      <span class="record-button-label">{isRecording ? "Stop" : isBusy ? "Wait" : "Speak"}</span>
    </button>
  </div>

  <div class="recorder-readout">
    <div class="recorder-timer" aria-live="polite">{formatDuration(elapsed)}<span class="timer-unit">min</span></div>
    <div class="recorder-wave"><Waveform level={level} active={isRecording} bars={28} /></div>
    <h2>{title}</h2>
    <p>{subtitle}</p>
  </div>

  {#if engine.state === "loading" || engine.state === "transcribing"}
    <div class="engine-progress" role="status">
      <div class="engine-progress-head">
        <span><Cpu size={14} /> {engine.state === "loading" ? "Preparing on-device engine" : "Transcribing locally"}</span>
        <span>{Math.round(engine.progress)}%</span>
      </div>
      <div class="progress-track"><span style={`width: ${Math.max(4, engine.progress)}%`}></span></div>
      <p>{engine.detail}</p>
    </div>
  {/if}

  {#if hasError}
    <div class="recorder-error"><CircleAlert size={16} /><span>{engine.error}</span></div>
  {/if}

  <div class="recorder-tools">
    <button class="tool-pill" onclick={() => fileInput?.click()} disabled={isBusy || isRecording}><Upload size={15} /> Transcribe a file</button>
    <input bind:this={fileInput} type="file" accept="audio/*,video/mp4,video/webm" hidden onchange={pickFile} />
    <button class="tool-pill" onclick={onPrepare} disabled={isBusy || isRecording}><WandSparkles size={15} /> Prepare engine</button>
  </div>

  <div class="recorder-meta">
    <button onclick={onOpenSettings} class="meta-chip"><Cpu size={13} /> {modelName} <span>·</span> {languageLabel}</button>
    <span class="meta-chip is-static">Whisper · local</span>
  </div>
</section>
