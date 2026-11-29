import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Clipboard,
  Download,
  FileText,
  FileType2,
  Keyboard,
  Save,
  Send,
  Sparkles,
  Trash2
} from "lucide-react";
import { wordCount } from "../lib/export";
import type { Note, RecordPhase } from "../lib/types";

interface Draft extends Note {}

interface EditorCardProps {
  draft: Draft;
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
}

export function EditorCard({
  draft,
  phase,
  savedFlash,
  nativeTyping,
  onTitle,
  onText,
  onSave,
  onCopy,
  onType,
  onMarkdown,
  onDocx,
  onClear
}: EditorCardProps) {
  const [downloadOpen, setDownloadOpen] = useState(false);
  const downloadRef = useRef<HTMLDivElement>(null);
  const text = draft.text;
  const words = wordCount(text);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (downloadRef.current && !downloadRef.current.contains(event.target as Node)) setDownloadOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <section className="editor-card" aria-label="Transcript editor">
      <div className="editor-head">
        <div>
          <span className="eyebrow"><Sparkles size={14} /> Your transcript</span>
          <input
            className="note-title-input"
            value={draft.title}
            onChange={(event) => onTitle(event.target.value)}
            placeholder="Give this note a title…"
            aria-label="Note title"
          />
        </div>
        <div className="editor-stats">
          <span>{words} {words === 1 ? "word" : "words"}</span>
          <span className="stats-divider" />
          <span className={savedFlash ? "save-flash" : ""}>
            {savedFlash ? <><Check size={13} /> Saved</> : "Draft"}
          </span>
        </div>
      </div>

      <div className="editor-paper">
        <textarea
          value={text}
          onChange={(event) => onText(event.target.value)}
          placeholder="Your spoken words will appear here. You can also type, edit, and polish before saving."
          spellCheck
          aria-label="Transcript text"
        />
        {!text && (
          <div className="editor-empty-hint" aria-hidden="true">
            <span className="hint-line" />
            <span className="hint-line short" />
            <span className="hint-line" />
            <span className="hint-line medium" />
          </div>
        )}
      </div>

      <div className="editor-actions">
        <div className="editor-actions-left">
          <button className="button button-secondary" onClick={onCopy} disabled={!text.trim()}>
            <Clipboard size={16} /> Copy
          </button>
          <button
            className="button button-primary type-button"
            onClick={onType}
            disabled={!text.trim() || phase === "processing"}
            title={nativeTyping ? "Type into the app you were using" : "Copies your words so you can paste anywhere"}
          >
            <Keyboard size={16} />
            {nativeTyping ? "Type into app" : "Type anywhere"}
            <Send size={14} className="type-send" />
          </button>
        </div>

        <div className="editor-actions-right">
          <button className="icon-button editor-icon" onClick={onClear} disabled={!text.trim()} aria-label="Clear transcript">
            <Trash2 size={17} />
          </button>
          <button className="button button-secondary save-button" onClick={onSave}>
            <Save size={16} /> Save note
          </button>
          <div className="download-wrap" ref={downloadRef}>
            <button className="button button-dark" onClick={() => setDownloadOpen((open) => !open)} aria-expanded={downloadOpen}>
              <Download size={16} /> Export <ChevronDown size={14} className={downloadOpen ? "chevron-up" : ""} />
            </button>
            {downloadOpen && (
              <div className="download-menu">
                <button onClick={() => { setDownloadOpen(false); onMarkdown(); }}>
                  <span className="file-icon md">MD</span>
                  <span><strong>Markdown</strong><small>Lightweight & portable</small></span>
                </button>
                <button onClick={() => { setDownloadOpen(false); onDocx(); }}>
                  <span className="file-icon docx"><FileType2 size={17} /></span>
                  <span><strong>Word document</strong><small>Polished .docx file</small></span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="editor-foot">
        <span><FileText size={13} /> Autosaved as a local draft</span>
        <span className="keyboard-hint"><kbd>⌘</kbd><kbd>↵</kbd> save</span>
      </div>
    </section>
  );
}
