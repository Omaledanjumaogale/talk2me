import { useRef } from "react";
import {
  AudioLines,
  CircleAlert,
  Cpu,
  LoaderCircle,
  Mic,
  Square,
  Upload,
  WandSparkles
} from "lucide-react";
import type { EngineStatus, RecordPhase } from "../lib/types";
import { formatDuration } from "../lib/audio";
import { Waveform } from "./Waveform";

interface RecorderCardProps {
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
}

export function RecorderCard({
  phase,
  level,
  elapsed,
  engine,
  modelName,
  languageLabel,
  onToggle,
  onUpload,
  onPrepare,
  onOpenSettings
}: RecorderCardProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const isRecording = phase === "recording";
  const isBusy = phase === "requesting" || phase === "processing";
  const hasError = phase === "error";

  const title = hasError
    ? "That didn’t quite work"
    : isRecording
      ? "I’m listening…"
      : phase === "requesting"
        ? "Opening your mic…"
        : phase === "processing"
          ? "Turning voice into text…"
          : phase === "done"
            ? "Beautifully said"
            : "Tap the mic and speak";

  const subtitle = hasError
    ? engine.error || "Check your microphone permission and try again."
    : isRecording
      ? "Take your time. Tap again when you’re finished."
      : phase === "processing"
        ? engine.detail || "Running entirely on your device."
        : phase === "done"
          ? "Your words are in the transcript, ready to edit or send."
          : "Record a thought, a meeting note, or a message. Nothing is uploaded.";

  return (
    <section className={`recorder-card phase-${phase}`} aria-label="Voice recorder">
      <div className="card-topline">
        <span className="eyebrow"><AudioLines size={14} /> Live dictation</span>
        <span className="card-status">
          <span className={`status-dot ${isRecording ? "is-live is-pulsing" : ""}`} />
          {isRecording ? "Recording" : "Ready"}
        </span>
      </div>

      <div className="recorder-stage">
        <div className="recorder-halo" aria-hidden="true" />
        <div className="recorder-orbit orbit-one" aria-hidden="true" />
        <div className="recorder-orbit orbit-two" aria-hidden="true" />
        <button
          className={`record-button ${isRecording ? "is-recording" : ""} ${isBusy ? "is-busy" : ""}`}
          onClick={onToggle}
          disabled={isBusy}
          aria-label={isRecording ? "Stop recording" : "Start recording"}
        >
          <span className="record-button-sheen" aria-hidden="true" />
          {isBusy ? (
            <LoaderCircle size={34} className="spin" />
          ) : isRecording ? (
            <Square size={30} fill="currentColor" strokeWidth={0} />
          ) : (
            <Mic size={36} strokeWidth={1.65} />
          )}
          <span className="record-button-label">
            {isRecording ? "Stop" : isBusy ? "Wait" : "Speak"}
          </span>
        </button>
      </div>

      <div className="recorder-readout">
        <div className="recorder-timer" aria-live="polite">
          {formatDuration(elapsed)}
          <span className="timer-unit">min</span>
        </div>
        <div className="recorder-wave">
          <Waveform level={level} active={isRecording} bars={28} />
        </div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>

      {(engine.state === "loading" || engine.state === "transcribing") && (
        <div className="engine-progress" role="status">
          <div className="engine-progress-head">
            <span><Cpu size={14} /> {engine.state === "loading" ? "Preparing on-device engine" : "Transcribing locally"}</span>
            <span>{Math.round(engine.progress)}%</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${Math.max(4, engine.progress)}%` }} />
          </div>
          <p>{engine.detail}</p>
        </div>
      )}

      {hasError && (
        <div className="recorder-error">
          <CircleAlert size={16} />
          <span>{engine.error}</span>
        </div>
      )}

      <div className="recorder-tools">
        <button className="tool-pill" onClick={() => fileRef.current?.click()} disabled={isBusy || isRecording}>
          <Upload size={15} /> Transcribe a file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,video/mp4,video/webm"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onUpload(file);
            event.currentTarget.value = "";
          }}
        />
        <button className="tool-pill" onClick={onPrepare} disabled={isBusy || isRecording}>
          <WandSparkles size={15} /> Prepare engine
        </button>
      </div>

      <div className="recorder-meta">
        <button onClick={onOpenSettings} className="meta-chip">
          <Cpu size={13} /> {modelName} <span>·</span> {languageLabel}
        </button>
        <span className="meta-chip is-static">Whisper · local</span>
      </div>
    </section>
  );
}
