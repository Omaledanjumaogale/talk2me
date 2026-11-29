<script lang="ts">
  import { ArrowUpRight, Clock3, Download, FileText, Search, Sparkles, Trash2 } from "lucide-svelte";
  import type { Note } from "$lib/types";
  import { relativeTime, titleFromText } from "$lib/format";
  import { wordCount } from "$lib/export";

  let {
    notes = [],
    onOpen,
    onDelete,
    onMarkdown,
    onDocx,
    onNew
  }: {
    notes: Note[];
    onOpen: (note: Note) => void;
    onDelete: (id: string) => void;
    onMarkdown: (note: Note) => void;
    onDocx: (note: Note) => void;
    onNew: () => void;
  } = $props();

  type Filter = "all" | "week" | "long";
  let query = $state("");
  let filter = $state<Filter>("all");

  let filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((note) => {
      if (q && !`${note.title} ${note.text}`.toLowerCase().includes(q)) return false;
      if (filter === "week" && Date.now() - note.updatedAt > 7 * 24 * 60 * 60 * 1000) return false;
      if (filter === "long" && wordCount(note.text) < 120) return false;
      return true;
    });
  });

  let totalWords = $derived(notes.reduce((sum, note) => sum + wordCount(note.text), 0));
</script>

<div class="view library-view">
  <section class="library-head">
    <div>
      <span class="eyebrow"><Sparkles size={14} /> Your words, in one place</span>
      <h1>The <em>library.</em></h1>
      <p>Search every transcript, revisit a thought, or take your words with you.</p>
    </div>
    <div class="library-summary">
      <div><strong>{notes.length}</strong><span>notes</span></div>
      <div><strong>{totalWords.toLocaleString()}</strong><span>words captured</span></div>
      <button class="button button-primary" onclick={onNew}>New note <ArrowUpRight size={15} /></button>
    </div>
  </section>

  <div class="library-toolbar">
    <label class="search-field">
      <Search size={17} />
      <input bind:value={query} placeholder="Search your voice notes…" aria-label="Search notes" />
      {#if query}<button onclick={() => (query = "")} aria-label="Clear search">×</button>{/if}
    </label>
    <div class="filter-tabs" role="tablist" aria-label="Filter notes">
      {#each [["all", "All notes"], ["week", "This week"], ["long", "Long-form"]] as [id, label]}
        <button class={filter === id ? "is-active" : ""} onclick={() => (filter = id as Filter)} role="tab" aria-selected={filter === id}>
          {label}
        </button>
      {/each}
    </div>
  </div>

  {#if filtered.length === 0}
    <div class="library-empty">
      <div class="empty-illustration">
        <span class="empty-bubble"><FileText size={32} /></span>
        <span class="empty-spark one">✦</span>
        <span class="empty-spark two">✦</span>
      </div>
      <h2>{notes.length === 0 ? "A quiet library, for now." : "No notes match that."}</h2>
      <p>
        {notes.length === 0
          ? "Your first transcript will live here — safe, searchable, and always on this device."
          : "Try another search or filter to find what you’re looking for."}
      </p>
      {#if notes.length === 0}<button class="button button-primary" onclick={onNew}>Record your first note</button>{/if}
    </div>
  {:else}
    <div class="notes-grid">
      {#each filtered as note, index (note.id)}
        <article class="note-card" style={`animation-delay: ${index * 45}ms`}>
          <button class="note-card-body" onclick={() => onOpen(note)}>
            <span class="note-card-top">
              <span class="note-type"><span class="note-type-dot"></span> Voice note</span>
              <span class="note-card-arrow"><ArrowUpRight size={16} /></span>
            </span>
            <h3>{note.title || titleFromText(note.text)}</h3>
            <p>{note.text.slice(0, 180)}{note.text.length > 180 ? "…" : ""}</p>
            <span class="note-card-meta">
              <span><Clock3 size={12} /> {relativeTime(note.updatedAt)}</span>
              <span>{wordCount(note.text)} words</span>
              <span>{Math.max(1, Math.round(note.durationSec))}s audio</span>
            </span>
          </button>
          <div class="note-card-actions">
            <button onclick={() => onMarkdown(note)} title="Download Markdown" aria-label={`Download ${note.title || "note"} as Markdown`}><Download size={14} /> MD</button>
            <button onclick={() => onDocx(note)} title="Download Word document" aria-label={`Download ${note.title || "note"} as Word document`}><Download size={14} /> DOCX</button>
            <button class="danger" onclick={() => onDelete(note.id)} title="Delete note" aria-label={`Delete ${note.title || "note"}`}><Trash2 size={14} /></button>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</div>
