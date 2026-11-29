<script lang="ts">
  import { ArrowRight, Clock3, Cpu, FileText, MoreHorizontal, ShieldCheck, Sparkles, WifiOff, Zap } from "lucide-svelte";
  import type { EngineStatus, Note, RecordPhase, View } from "$lib/types";
  import { greeting, relativeTime, titleFromText } from "$lib/format";
  import { wordCount } from "$lib/export";
  import RecorderCard from "./RecorderCard.svelte";
  import EditorCard from "./EditorCard.svelte";

  let {
    draft,
    notes = [],
    phase,
    level = 0,
    elapsed = 0,
    engine,
    modelName,
    languageLabel,
    savedFlash = false,
    nativeTyping = false,
    onToggleRecord,
    onUpload,
    onPrepare,
    onNavigate,
    onTitle,
    onText,
    onSave,
    onCopy,
    onType,
    onMarkdown,
    onDocx,
    onClear,
    onOpenNote
  }: {
    draft: Note;
    notes: Note[];
    phase: RecordPhase;
    level: number;
    elapsed: number;
    engine: EngineStatus;
    modelName: string;
    languageLabel: string;
    savedFlash: boolean;
    nativeTyping: boolean;
    onToggleRecord: () => void;
    onUpload: (file: File) => void;
    onPrepare: () => void;
    onNavigate: (view: View) => void;
    onTitle: (title: string) => void;
    onText: (text: string) => void;
    onSave: () => void;
    onCopy: () => void;
    onType: () => void;
    onMarkdown: () => void;
    onDocx: () => void;
    onClear: () => void;
    onOpenNote: (note: Note) => void;
  } = $props();

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
</script>

<div class="view studio-view">
  <section class="hero">
    <div class="hero-copy">
      <div class="hero-kicker">
        <span class="kicker-dot"></span>
        <span>{today}</span>
        <span class="kicker-separator"></span>
        <span>Ready for your voice</span>
      </div>
      <h1>{greeting()}. <em>Let’s talk.</em></h1>
      <p class="hero-lede">
        Speak naturally. Talk2Me turns your voice into clean, editable text — then keeps it
        private, saved, and ready for wherever you need it.
      </p>
      <div class="hero-badges">
        <span><ShieldCheck size={14} /> 100% on-device</span>
        <span><WifiOff size={14} /> Works offline</span>
        <span><Zap size={14} /> Instant export</span>
      </div>
    </div>

    <div class="hero-art" aria-hidden="true">
      <div class="art-glow"></div>
      <div class="art-bubble">
        <div class="art-bubble-top">
          <span class="art-dot"></span>
          <span class="art-line"></span>
          <span class="art-wave-icon"><Cpu size={14} /></span>
        </div>
        <div class="art-bubble-bars">
          {#each [0.32, 0.56, 0.92, 0.68, 0.42, 0.76, 0.5, 0.28] as height, index}
            <span style={`height: ${height * 100}%; animation-delay: ${index * 90}ms`}></span>
          {/each}
        </div>
        <div class="art-bubble-caption"><Sparkles size={13} /> hearing you…</div>
      </div>
      <div class="art-note art-note-one">
        <span class="art-check">✓</span>
        <span><strong>Saved locally</strong><small>0 bytes uploaded</small></span>
      </div>
    </div>
  </section>

  <div class="studio-grid">
    <RecorderCard
      {phase}
      {level}
      {elapsed}
      {engine}
      {modelName}
      {languageLabel}
      onToggle={onToggleRecord}
      {onUpload}
      {onPrepare}
      onOpenSettings={() => onNavigate("settings")}
    />
    <EditorCard
      {draft}
      {phase}
      {savedFlash}
      {nativeTyping}
      {onTitle}
      {onText}
      {onSave}
      {onCopy}
      {onType}
      {onMarkdown}
      {onDocx}
      {onClear}
    />
  </div>

  <section class="recent-section">
    <div class="section-heading">
      <div>
        <span class="eyebrow">Recent notes</span>
        <h2>Words worth keeping</h2>
      </div>
      <button class="text-button" onclick={() => onNavigate("library")}>View library <ArrowRight size={15} /></button>
    </div>

    {#if notes.length === 0}
      <div class="recent-empty">
        <span class="recent-empty-icon"><FileText size={22} /></span>
        <div>
          <strong>Your first note is one breath away.</strong>
          <p>Record something above, then save it here. Notes stay on this device.</p>
        </div>
      </div>
    {:else}
      <div class="recent-grid">
        {#each notes.slice(0, 3) as note, index (note.id)}
          <button class="recent-card" onclick={() => onOpenNote(note)} style={`animation-delay: ${index * 60}ms`}>
            <span class="recent-card-top">
              <span class="note-type"><span class="note-type-dot"></span> Voice note</span>
              <MoreHorizontal size={17} class="recent-more" />
            </span>
            <strong>{note.title || titleFromText(note.text)}</strong>
            <p>{note.text.slice(0, 112)}{note.text.length > 112 ? "…" : ""}</p>
            <span class="recent-card-meta">
              <span><Clock3 size={12} /> {relativeTime(note.updatedAt)}</span>
              <span>{wordCount(note.text)} words</span>
            </span>
          </button>
        {/each}
      </div>
    {/if}
  </section>
</div>
