import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Clock3,
  Download,
  FileText,
  Search,
  Sparkles,
  Trash2
} from "lucide-react";
import type { Note } from "../lib/types";
import { relativeTime, titleFromText } from "../lib/format";
import { wordCount } from "../lib/export";

interface LibraryViewProps {
  notes: Note[];
  onOpen: (note: Note) => void;
  onDelete: (id: string) => void;
  onMarkdown: (note: Note) => void;
  onDocx: (note: Note) => void;
  onNew: () => void;
}

type Filter = "all" | "week" | "long";

export function LibraryView({ notes, onOpen, onDelete, onMarkdown, onDocx, onNew }: LibraryViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((note) => {
      if (q && !`${note.title} ${note.text}`.toLowerCase().includes(q)) return false;
      if (filter === "week" && Date.now() - note.updatedAt > 7 * 24 * 60 * 60 * 1000) return false;
      if (filter === "long" && wordCount(note.text) < 120) return false;
      return true;
    });
  }, [notes, query, filter]);

  const totalWords = notes.reduce((sum, note) => sum + wordCount(note.text), 0);

  return (
    <div className="view library-view">
      <section className="library-head">
        <div>
          <span className="eyebrow"><Sparkles size={14} /> Your words, in one place</span>
          <h1>The <em>library.</em></h1>
          <p>Search every transcript, revisit a thought, or take your words with you.</p>
        </div>
        <div className="library-summary">
          <div><strong>{notes.length}</strong><span>notes</span></div>
          <div><strong>{totalWords.toLocaleString()}</strong><span>words captured</span></div>
          <button className="button button-primary" onClick={onNew}>New note <ArrowUpRight size={15} /></button>
        </div>
      </section>

      <div className="library-toolbar">
        <label className="search-field">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your voice notes…"
            aria-label="Search notes"
          />
          {query && <button onClick={() => setQuery("")} aria-label="Clear search">×</button>}
        </label>
        <div className="filter-tabs" role="tablist" aria-label="Filter notes">
          {([
            ["all", "All notes"],
            ["week", "This week"],
            ["long", "Long-form"]
          ] as const).map(([id, label]) => (
            <button key={id} className={filter === id ? "is-active" : ""} onClick={() => setFilter(id)} role="tab" aria-selected={filter === id}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="library-empty">
          <div className="empty-illustration">
            <span className="empty-bubble"><FileText size={32} /></span>
            <span className="empty-spark one">✦</span>
            <span className="empty-spark two">✦</span>
          </div>
          <h2>{notes.length === 0 ? "A quiet library, for now." : "No notes match that."}</h2>
          <p>
            {notes.length === 0
              ? "Your first transcript will live here — safe, searchable, and always on this device."
              : "Try another search or filter to find what you’re looking for."}
          </p>
          {notes.length === 0 && <button className="button button-primary" onClick={onNew}>Record your first note</button>}
        </div>
      ) : (
        <div className="notes-grid">
          {filtered.map((note, index) => (
            <article className="note-card" key={note.id} style={{ animationDelay: `${index * 45}ms` }}>
              <button className="note-card-body" onClick={() => onOpen(note)}>
                <span className="note-card-top">
                  <span className="note-type"><span className="note-type-dot" /> Voice note</span>
                  <span className="note-card-arrow"><ArrowUpRight size={16} /></span>
                </span>
                <h3>{note.title || titleFromText(note.text)}</h3>
                <p>{note.text.slice(0, 180)}{note.text.length > 180 ? "…" : ""}</p>
                <span className="note-card-meta">
                  <span><Clock3 size={12} /> {relativeTime(note.updatedAt)}</span>
                  <span>{wordCount(note.text)} words</span>
                  <span>{Math.max(1, Math.round(note.durationSec))}s audio</span>
                </span>
              </button>
              <div className="note-card-actions">
                <button onClick={() => onMarkdown(note)} title="Download Markdown" aria-label={`Download ${note.title || "note"} as Markdown`}><Download size={14} /> MD</button>
                <button onClick={() => onDocx(note)} title="Download Word document" aria-label={`Download ${note.title || "note"} as Word document`}><Download size={14} /> DOCX</button>
                <button className="danger" onClick={() => onDelete(note.id)} title="Delete note" aria-label={`Delete ${note.title || "note"}`}><Trash2 size={14} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
