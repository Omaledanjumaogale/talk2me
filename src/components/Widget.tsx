import {
  ArrowUpRight,
  Check,
  Clipboard,
  Keyboard,
  Maximize2,
  Mic,
  Minimize2,
  PictureInPicture2,
  Square,
  X
} from "lucide-react";
import type { EngineStatus, RecordPhase } from "../lib/types";
import { formatDuration } from "../lib/audio";
import { Waveform } from "./Waveform";
import { LogoMark } from "./Logo";

interface WidgetProps {
  open: boolean;
  inPip: boolean;
  phase: RecordPhase;
  level: number;
  elapsed: number;
  text: string;
  engine: EngineStatus;
  nativeTyping: boolean;
  onToggleOpen: () => void;
  onToggleRecord: () => void;
  onCopy: () => void;
  onType: () => void;
  onPopout: () => void;
  onOpenStudio: () => void;
}

export function Widget({
  open,
  inPip,
  phase,
  level,
  elapsed,
  text,
  engine,
  nativeTyping,
  onToggleOpen,
  onToggleRecord,
  onCopy,
  onType,
  onPopout,
  onOpenStudio
}: WidgetProps) {
  const recording = phase === "recording";
  const busy = phase === "requesting" || phase === "processing";
  const preview = text.trim();

  if (!inPip && !open) {
    return (
      <button className={`widget-bubble ${recording ? "is-recording" : ""}`} onClick={onToggleOpen} aria-label="Open quick capture">
        <span className="widget-bubble-ring" />
        <span className="widget-bubble-inner">
          {recording ? <Waveform level={level} active compact bars={7} /> : <LogoMark size={32} />}
        </span>
        <span className="widget-bubble-label">Quick capture</span>
      </button>
    );
  }

  return (
    <section className={`widget-panel ${inPip ? "in-pip" : ""}`} aria-label="Quick capture widget">
      <header className="widget-head">
        <span className="widget-brand">
          <LogoMark size={28} />
          <span><strong>Quick capture</strong><small>Talk2Me</small></span>
        </span>
        <span className="widget-head-actions">
          {!inPip && (
            <button className="widget-icon-button" onClick={onPopout} title="Pop out as a floating widget" aria-label="Pop out as a floating widget">
              <PictureInPicture2 size={16} />
            </button>
          )}
          {!inPip ? (
            <button className="widget-icon-button" onClick={onToggleOpen} title="Minimize" aria-label="Minimize quick capture">
              <Minimize2 size={16} />
            </button>
          ) : (
            <span className="widget-live-chip"><span className="status-dot is-live" /> floating</span>
          )}
        </span>
      </header>

      <div className="widget-stage">
        <button
          className={`widget-record ${recording ? "is-recording" : ""}`}
          onClick={onToggleRecord}
          disabled={busy}
          aria-label={recording ? "Stop recording" : "Start recording"}
        >
          {recording ? <Square size={18} fill="currentColor" /> : <Mic size={20} />}
        </button>
        <div className="widget-timer">
          <strong>{formatDuration(elapsed)}</strong>
          <span>{recording ? "listening" : busy ? "thinking" : "ready"}</span>
        </div>
        <div className={`widget-wave ${recording ? "is-live" : ""}`}>
          <Waveform level={level} active={recording} compact bars={12} />
        </div>
      </div>

      {busy && (
        <div className="widget-progress">
          <span style={{ width: `${Math.max(6, engine.progress)}%` }} />
        </div>
      )}

      <div className="widget-transcript">
        {preview ? (
          <p>{preview.length > 260 ? `${preview.slice(0, 260)}…` : preview}</p>
        ) : (
          <span className="widget-placeholder">
            {recording ? "Speak — your words will land here." : "Your latest words appear here, ready to send."}
          </span>
        )}
      </div>

      <div className="widget-actions">
        <button onClick={onCopy} disabled={!preview} title="Copy"><Clipboard size={15} /><span>Copy</span></button>
        <button onClick={onType} disabled={!preview} title={nativeTyping ? "Type into the app you’re using" : "Copy to clipboard, then paste anywhere"} aria-label={nativeTyping ? "Type transcript into the app you’re using" : "Copy transcript to clipboard"}><Keyboard size={15} /><span>{nativeTyping ? "Type" : "Paste"}</span></button>
        <button onClick={onOpenStudio} title="Open full studio"><Maximize2 size={15} /><span>Studio</span></button>
      </div>

      <footer className="widget-foot">
        <span><span className="status-dot is-live" /> On-device</span>
        <span className="widget-brand-line"><LogoMark size={13} /> talk2me</span>
      </footer>
    </section>
  );
}
