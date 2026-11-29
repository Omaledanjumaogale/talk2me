import { Cpu, ShieldCheck, Sparkles, WifiOff, Zap } from "lucide-react";
import type { EngineStatus, Note, RecordPhase, View } from "../lib/types";
import { greeting } from "../lib/format";
import { RecorderCard } from "./RecorderCard";
import { EditorCard } from "./EditorCard";
import { RecentNotes } from "./RecentNotes";

interface StudioViewProps {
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
}

export function StudioView(props: StudioViewProps) {
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });

  return (
    <div className="view studio-view">
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="kicker-dot" />
            <span>{today}</span>
            <span className="kicker-separator" />
            <span>Ready for your voice</span>
          </div>
          <h1>
            {greeting()}. <em>Let’s talk.</em>
          </h1>
          <p className="hero-lede">
            Speak naturally. Talk2Me turns your voice into clean, editable text — then keeps it
            private, saved, and ready for wherever you need it.
          </p>
          <div className="hero-badges">
            <span><ShieldCheck size={14} /> 100% on-device</span>
            <span><WifiOff size={14} /> Works offline</span>
            <span><Zap size={14} /> Instant export</span>
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="art-glow" />
          <div className="art-bubble">
            <div className="art-bubble-top">
              <span className="art-dot" />
              <span className="art-line" />
              <span className="art-wave-icon"><Cpu size={14} /></span>
            </div>
            <div className="art-bubble-bars">
              {[0.32, 0.56, 0.92, 0.68, 0.42, 0.76, 0.5, 0.28].map((height, index) => (
                <span key={index} style={{ height: `${height * 100}%`, animationDelay: `${index * 90}ms` }} />
              ))}
            </div>
            <div className="art-bubble-caption">
              <Sparkles size={13} /> hearing you…
            </div>
          </div>
          <div className="art-note art-note-one">
            <span className="art-check">✓</span>
            <span><strong>Saved locally</strong><small>0 bytes uploaded</small></span>
          </div>
        </div>
      </section>

      <div className="studio-grid">
        <RecorderCard
          phase={props.phase}
          level={props.level}
          elapsed={props.elapsed}
          engine={props.engine}
          modelName={props.modelName}
          languageLabel={props.languageLabel}
          onToggle={props.onToggleRecord}
          onUpload={props.onUpload}
          onPrepare={props.onPrepare}
          onOpenSettings={() => props.onNavigate("settings")}
        />
        <EditorCard
          draft={props.draft}
          phase={props.phase}
          savedFlash={props.savedFlash}
          nativeTyping={props.nativeTyping}
          onTitle={props.onTitle}
          onText={props.onText}
          onSave={props.onSave}
          onCopy={props.onCopy}
          onType={props.onType}
          onMarkdown={props.onMarkdown}
          onDocx={props.onDocx}
          onClear={props.onClear}
        />
      </div>

      <RecentNotes notes={props.notes} onOpen={props.onOpenNote} onViewAll={() => props.onNavigate("library")} />
    </div>
  );
}
