<script lang="ts">
  import {
    Check, ChevronDown, Clipboard, Download, FileText, FileType2, Keyboard, Save, Send, Sparkles, Trash2
  } from "lucide-svelte";
  import { wordCount } from "$lib/export";
  import type { Note, RecordPhase } from "$lib/types";

  let {
    draft,
    phase,
    savedFlash = false,
    nativeTyping = false,
    onTitle,
    onText,
    onSave,
    onCopy,
    onType,
    onMarkdown,
    onDocx,
    onClear
  }: {
    draft: Note;
    phase: RecordPhase;
    savedFlash: boolean;
    nativeTyping: boolean;
    onTitle: (title: string) => void;
    onText: (text: string) => void;
    onSave: () => void;
    onCopy: () => void;
    onType: () => void;
    onMarkdown: () => void;
    onDocx: () => void;
    onClear: () => void;
  } = $props();

  let downloadOpen = $state(false);
  let text = $derived(draft.text);
  let words = $derived(wordCount(text));
</script>

<svelte:window onclick={(event) => {
  const target = event.target as HTMLElement;
  if (downloadOpen && !target.closest(".download-wrap")) downloadOpen = false;
}} />

<section class="editor-card" aria-label="Transcript editor">
  <div class="editor-head">
    <div>
      <span class="eyebrow"><Sparkles size={14} /> Your transcript</span>
      <input class="note-title-input" value={draft.title} oninput={(event) => onTitle(event.currentTarget.value)} placeholder="Give this note a title…" aria-label="Note title" />
    </div>
    <div class="editor-stats">
      <span>{words} {words === 1 ? "word" : "words"}</span>
      <span class="stats-divider"></span>
      <span class={savedFlash ? "save-flash" : ""}>
        {#if savedFlash}<Check size={13} /> Saved{:else}Draft{/if}
      </span>
    </div>
  </div>

  <div class="editor-paper">
    <textarea value={text} oninput={(event) => onText(event.currentTarget.value)} placeholder="Your spoken words will appear here. You can also type, edit, and polish before saving." spellcheck aria-label="Transcript text"></textarea>
    {#if !text}
      <div class="editor-empty-hint" aria-hidden="true">
        <span class="hint-line"></span>
        <span class="hint-line short"></span>
        <span class="hint-line"></span>
        <span class="hint-line medium"></span>
      </div>
    {/if}
  </div>

  <div class="editor-actions">
    <div class="editor-actions-left">
      <button class="button button-secondary" onclick={onCopy} disabled={!text.trim()}><Clipboard size={16} /> Copy</button>
      <button class="button button-primary type-button" onclick={onType} disabled={!text.trim() || phase === "processing"} title={nativeTyping ? "Type into the app you were using" : "Copies your words so you can paste anywhere"}>
        <Keyboard size={16} /> {nativeTyping ? "Type into app" : "Type anywhere"} <Send size={14} class="type-send" />
      </button>
    </div>

    <div class="editor-actions-right">
      <button class="icon-button editor-icon" onclick={onClear} disabled={!text.trim()} aria-label="Clear transcript"><Trash2 size={17} /></button>
      <button class="button button-secondary save-button" onclick={onSave}><Save size={16} /> Save note</button>
      <div class="download-wrap">
        <button class="button button-dark" onclick={() => (downloadOpen = !downloadOpen)} aria-expanded={downloadOpen}>
          <Download size={16} /> Export <ChevronDown size={14} class={downloadOpen ? "chevron-up" : ""} />
        </button>
        {#if downloadOpen}
          <div class="download-menu">
            <button onclick={() => { downloadOpen = false; onMarkdown(); }}>
              <span class="file-icon md">MD</span>
              <span><strong>Markdown</strong><small>Lightweight & portable</small></span>
            </button>
            <button onclick={() => { downloadOpen = false; onDocx(); }}>
              <span class="file-icon docx"><FileType2 size={17} /></span>
              <span><strong>Word document</strong><small>Polished .docx file</small></span>
            </button>
          </div>
        {/if}
      </div>
    </div>
  </div>

  <div class="editor-foot">
    <span><FileText size={13} /> Autosaved as a local draft</span>
    <span class="keyboard-hint"><kbd>⌘</kbd><kbd>↵</kbd> save</span>
  </div>
</section>
