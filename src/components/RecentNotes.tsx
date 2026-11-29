import { ArrowRight, Clock3, FileText, MoreHorizontal } from "lucide-react";
import type { Note } from "../lib/types";
import { relativeTime, titleFromText } from "../lib/format";
import { wordCount } from "../lib/export";

interface RecentNotesProps {
  notes: Note[];
  onOpen: (note: Note) => void;
  onViewAll: () => void;
}

export function RecentNotes({ notes, onOpen, onViewAll }: RecentNotesProps) {
  return (
    <section className="recent-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Recent notes</span>
          <h2>Words worth keeping</h2>
        </div>
        <button className="text-button" onClick={onViewAll}>
          View library <ArrowRight size={15} />
        </button>
      </div>

      {notes.length === 0 ? (
        <div className="recent-empty">
          <span className="recent-empty-icon"><FileText size={22} /></span>
          <div>
            <strong>Your first note is one breath away.</strong>
            <p>Record something above, then save it here. Notes stay on this device.</p>
          </div>
        </div>
      ) : (
        <div className="recent-grid">
          {notes.slice(0, 3).map((note, index) => (
            <button
              key={note.id}
              className="recent-card"
              onClick={() => onOpen(note)}
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <span className="recent-card-top">
                <span className="note-type"><span className="note-type-dot" /> Voice note</span>
                <MoreHorizontal size={17} className="recent-more" />
              </span>
              <strong>{note.title || titleFromText(note.text)}</strong>
              <p>{note.text.slice(0, 112)}{note.text.length > 112 ? "…" : ""}</p>
              <span className="recent-card-meta">
                <span><Clock3 size={12} /> {relativeTime(note.updatedAt)}</span>
                <span>{wordCount(note.text)} words</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
