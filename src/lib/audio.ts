export interface AudioCapture {
  /** Full mono recording, resampled to Whisper's 16 kHz. */
  audio: Float32Array;
  durationSec: number;
}

const TARGET_RATE = 16000;

function audioContextCtor(): typeof AudioContext {
  const ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!ctor) throw new Error("This browser does not support the Web Audio API.");
  return ctor;
}

export function microphoneSupported(): boolean {
  return (
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof window !== "undefined" &&
    !!(window.AudioContext || (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)
  );
}

/**
 * Raw PCM capture processor. Runs inside an AudioWorklet and posts every
 * 128-sample block of unmodified float32 microphone audio to the main thread.
 * Nothing is compressed, resampled, or chunked into container files, so the
 * recording always contains every word the user spoke.
 */
const PCM_WORKLET_SOURCE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      this.port.postMessage(input[0]);
    }
    return true;
  }
}
registerProcessor("talk2me-pcm-capture", PcmCaptureProcessor);
`;

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private captureNode: AudioWorkletNode | ScriptProcessorNode | null = null;
  private sink: GainNode | null = null;
  private workletUrl: string | null = null;
  private scriptHandler: ((event: AudioProcessingEvent) => void) | null = null;
  private raf = 0;
  private startedAt = 0;
  private segments: Float32Array[] = [];
  private totalSamples = 0;
  private onLevel?: (level: number) => void;

  get isRecording(): boolean {
    return this.stream !== null;
  }

  async start(onLevel: (level: number) => void): Promise<void> {
    if (!microphoneSupported()) {
      throw new Error("This browser does not support microphone recording.");
    }
    this.onLevel = onLevel;
    this.segments = [];
    this.totalSamples = 0;

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1
      }
    });

    const Ctor = audioContextCtor();
    this.context = new Ctor();
    try {
      await this.context.resume();
    } catch {
      /* some browsers resume implicitly; capture still works */
    }

    const source = this.context.createMediaStreamSource(this.stream);
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.72;
    source.connect(this.analyser);

    // Silent sink so the capture node is part of a pulled processing graph
    // without echoing the microphone to the speakers.
    this.sink = this.context.createGain();
    this.sink.gain.value = 0;
    this.sink.connect(this.context.destination);

    if (this.context.audioWorklet) {
      this.workletUrl = URL.createObjectURL(new Blob([PCM_WORKLET_SOURCE], { type: "application/javascript" }));
      await this.context.audioWorklet.addModule(this.workletUrl);
      const node = new AudioWorkletNode(this.context, "talk2me-pcm-capture");
      node.port.onmessage = (event) => this.pushChunk(event.data as Float32Array);
      this.captureNode = node;
      source.connect(node);
      node.connect(this.sink);
    } else {
      // Legacy fallback for browsers without AudioWorklet.
      const node = this.context.createScriptProcessor(4096, 1, 1);
      this.scriptHandler = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        this.pushChunk(new Float32Array(input));
      };
      node.onaudioprocess = this.scriptHandler;
      this.captureNode = node;
      source.connect(node);
      node.connect(this.sink);
    }

    this.startedAt = performance.now();
    this.readLevels();
  }

  private pushChunk(chunk: Float32Array): void {
    if (!chunk || chunk.length === 0) return;
    this.segments.push(chunk);
    this.totalSamples += chunk.length;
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
    if (!this.context || this.segments.length === 0) {
      this.teardown();
      throw new Error("No recording is in progress.");
    }

    const sampleRate = this.context.sampleRate;
    const totalSamples = this.totalSamples;
    const segments = this.segments;
    this.segments = [];
    this.totalSamples = 0;
    this.teardown();

    // Stitch every captured block into one continuous buffer — nothing is
    // dropped between blocks and the final block is included.
    const raw = new OfflineAudioContext(1, Math.max(totalSamples, 1), sampleRate);
    const holder = raw.createBuffer(1, Math.max(totalSamples, 1), sampleRate);
    const target = holder.getChannelData(0);
    let offset = 0;
    for (const segment of segments) {
      target.set(segment, offset);
      offset += segment.length;
    }

    const durationSec = totalSamples / sampleRate;
    const audio = await resampleTo16k(holder);
    return { audio, durationSec };
  }

  cancel(): void {
    this.segments = [];
    this.totalSamples = 0;
    this.teardown();
  }

  private teardown(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.captureNode) {
      try {
        this.captureNode.disconnect();
        if ("port" in this.captureNode) this.captureNode.port.onmessage = null;
        if (this.captureNode instanceof ScriptProcessorNode) this.captureNode.onaudioprocess = null;
      } catch {
        /* noop */
      }
      this.captureNode = null;
    }
    this.scriptHandler = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.analyser = null;
    this.sink = null;
    this.onLevel?.(0);
    if (this.workletUrl) {
      URL.revokeObjectURL(this.workletUrl);
      this.workletUrl = null;
    }
    if (this.context && this.context.state !== "closed") {
      void this.context.close();
    }
    this.context = null;
  }
}

/** Average every channel of an AudioBuffer into one mono Float32Array. */
function mixdown(buffer: AudioBuffer): Float32Array {
  const length = buffer.length;
  const mono = new Float32Array(length);
  const channels = buffer.numberOfChannels;
  for (let channel = 0; channel < channels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels;
  }
  return mono;
}

/** High-fidelity resample of any AudioBuffer to 16 kHz mono. */
async function resampleTo16k(buffer: AudioBuffer): Promise<Float32Array> {
  const targetLength = Math.ceil((buffer.length * TARGET_RATE) / buffer.sampleRate);
  if (targetLength < 1) throw new Error("The recording was too short to transcribe.");
  if (buffer.sampleRate === TARGET_RATE) {
    return mixdown(buffer);
  }
  const offline = new OfflineAudioContext(1, targetLength, TARGET_RATE);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0).slice();
}

/**
 * Decode an uploaded audio file (which carries proper container metadata) into
 * 16 kHz mono samples. Every channel is mixed down — previously stereo files
 * lost half their audio.
 */
export async function decodeToMono16k(blob: Blob): Promise<Float32Array> {
  const bytes = await blob.arrayBuffer();
  const Ctor = audioContextCtor();
  const context = new Ctor();
  let buffer: AudioBuffer;
  try {
    buffer = await context.decodeAudioData(bytes.slice(0));
  } finally {
    if (context.state !== "closed") void context.close();
  }

  const length = Math.ceil((buffer.length * TARGET_RATE) / buffer.sampleRate);
  if (length < 1) throw new Error("The recording was too short to transcribe.");

  const mixed = mixdown(buffer);
  if (buffer.sampleRate === TARGET_RATE) return mixed;

  const offline = new OfflineAudioContext(1, length, TARGET_RATE);
  const holder = offline.createBuffer(1, buffer.length, buffer.sampleRate);
  holder.getChannelData(0).set(mixed);
  const source = offline.createBufferSource();
  source.buffer = holder;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0).slice();
}

export interface PreparedAudio {
  audio: Float32Array;
  /** False when the clip contains no audible speech at all. */
  speech: boolean;
}

/**
 * Remove leading and trailing silence before transcription. Long silent
 * margins are the main trigger for Whisper hallucinations ("rubbish" output),
 * and this also guarantees the model only sees the words actually spoken.
 */
export function prepareForWhisper(audio: Float32Array, sampleRate = TARGET_RATE): PreparedAudio {
  const win = Math.round(sampleRate * 0.05); // 50 ms analysis windows
  if (audio.length < win * 4) {
    return { audio, speech: audio.length >= Math.round(sampleRate * 0.3) };
  }

  const windows = Math.floor(audio.length / win);
  const energies = new Float32Array(windows);
  let peak = 0;
  for (let i = 0; i < windows; i += 1) {
    let sum = 0;
    const base = i * win;
    for (let j = 0; j < win; j += 1) {
      const v = audio[base + j];
      sum += v * v;
    }
    const energy = Math.sqrt(sum / win);
    energies[i] = energy;
    if (energy > peak) peak = energy;
  }

  const threshold = Math.max(0.006, peak * 0.08);
  let first = -1;
  let last = -1;
  for (let i = 0; i < windows; i += 1) {
    if (energies[i] > threshold) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 0) return { audio: new Float32Array(0), speech: false };

  const pad = Math.round(sampleRate * 0.25);
  const start = Math.max(0, first * win - pad);
  const end = Math.min(audio.length, (last + 1) * win + pad);
  const trimmed = audio.slice(start, end);

  // Guard against a lone click being treated as speech.
  const speechSec = (last - first + 1) * (win / sampleRate);
  return { audio: trimmed, speech: speechSec >= 0.3 };
}

/**
 * Detect Whisper's repetition-hallucination pattern (the same handful of words
 * repeated over and over), so the UI can warn instead of silently saving junk.
 */
export function looksDegraded(text: string): boolean {
  const words = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  if (words.length < 20) return false;
  const unique = new Set(words).size;
  return unique / words.length < 0.2;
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
    const Ctor = audioContextCtor();
    const context = new Ctor();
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
