export interface AudioCapture {
  blob: Blob;
  durationSec: number;
  mimeType: string;
}

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus"
];

function bestMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
}

export function microphoneSupported(): boolean {
  return typeof navigator.mediaDevices?.getUserMedia === "function" && typeof MediaRecorder !== "undefined";
}

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private raf = 0;
  private startedAt = 0;
  private onLevel?: (level: number) => void;

  get isRecording(): boolean {
    return this.recorder?.state === "recording";
  }

  async start(onLevel: (level: number) => void): Promise<void> {
    if (!microphoneSupported()) {
      throw new Error("This browser does not support microphone recording.");
    }
    this.onLevel = onLevel;
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1
      }
    });

    this.context = new AudioContext();
    const source = this.context.createMediaStreamSource(this.stream);
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.72;
    source.connect(this.analyser);

    const mimeType = bestMimeType();
    this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    this.chunks = [];
    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.recorder.start(250);
    this.startedAt = performance.now();
    this.readLevels();
  }

  private readLevels = (): void => {
    if (!this.analyser) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) {
      const value = data[i] / 255;
      sum += value * value;
    }
    const rms = Math.sqrt(sum / data.length);
    const level = Math.min(1, Math.pow(rms * 2.8, 0.72));
    this.onLevel?.(level);
    this.raf = requestAnimationFrame(this.readLevels);
  };

  async stop(): Promise<AudioCapture> {
    if (!this.recorder || !this.stream) {
      throw new Error("No recording is in progress.");
    }
    const recorder = this.recorder;
    const durationSec = (performance.now() - this.startedAt) / 1000;
    const mimeType = recorder.mimeType || "audio/webm";

    const blob = await new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(this.chunks, { type: mimeType }));
      recorder.onerror = () => reject(new Error("Recording failed."));
      if (recorder.state === "inactive") {
        resolve(new Blob(this.chunks, { type: mimeType }));
      } else {
        recorder.stop();
      }
    });

    this.teardown();
    return { blob, durationSec, mimeType };
  }

  cancel(): void {
    try {
      if (this.recorder?.state === "recording") this.recorder.stop();
    } catch {
      /* noop */
    }
    this.teardown();
  }

  private teardown(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.analyser = null;
    this.recorder = null;
    this.onLevel?.(0);
    if (this.context && this.context.state !== "closed") {
      void this.context.close();
    }
    this.context = null;
  }
}

export async function decodeToMono16k(blob: Blob): Promise<Float32Array> {
  const bytes = await blob.arrayBuffer();
  const context = new AudioContext();
  let buffer: AudioBuffer;
  try {
    buffer = await context.decodeAudioData(bytes.slice(0));
  } finally {
    if (context.state !== "closed") void context.close();
  }

  const targetRate = 16000;
  const length = Math.ceil(buffer.duration * targetRate);
  if (length < 1) throw new Error("The recording was too short to transcribe.");
  const offline = new OfflineAudioContext(1, length, targetRate);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0).slice();
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mm = Math.floor(total / 60).toString().padStart(2, "0");
  const ss = (total % 60).toString().padStart(2, "0");
  return `${mm}:${ss}`;
}

export function playCue(kind: "start" | "stop", enabled: boolean): void {
  if (!enabled) return;
  try {
    const context = new AudioContext();
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = "sine";
    osc.frequency.value = kind === "start" ? 660 : 520;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.16);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + 0.18);
    osc.onended = () => void context.close();
  } catch {
    /* audio cue is best effort */
  }
}
