export interface EngineEvent {
  stage: "loading" | "ready" | "transcribing";
  progress: number;
  detail: string;
  file?: string;
}

interface Pending {
  resolve: (text: string) => void;
  reject: (error: Error) => void;
  onEvent?: (event: EngineEvent) => void;
}

export class WhisperClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, Pending>();

  constructor() {
    this.worker = new Worker(new URL("../workers/whisper.worker.ts", import.meta.url), {
      type: "module",
      name: "talk2me-whisper"
    });
    this.worker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        type: string;
        id: number;
        stage?: EngineEvent["stage"];
        progress?: number;
        detail?: string;
        file?: string;
        text?: string;
        message?: string;
      };
      const request = this.pending.get(data.id);
      if (!request) return;

      if (data.type === "status") {
        request.onEvent?.({
          stage: data.stage ?? "loading",
          progress: data.progress ?? 0,
          detail: data.detail ?? "",
          file: data.file
        });
      } else if (data.type === "result" || data.type === "ready") {
        this.pending.delete(data.id);
        request.resolve(data.text ?? "");
      } else if (data.type === "error") {
        this.pending.delete(data.id);
        request.reject(new Error(data.message ?? "Transcription failed."));
      }
    };
    this.worker.onerror = (event) => {
      const detail = event.error instanceof Error ? event.error.message : event.message;
      const location = event.filename ? ` (${event.filename}:${event.lineno}:${event.colno})` : "";
      this.pending.forEach((request) => request.reject(new Error(`${detail || "Speech engine crashed"}.${location}`)));
      this.pending.clear();
    };
    this.worker.onmessageerror = () => {
      this.pending.forEach((request) => request.reject(new Error("The speech engine sent an unreadable response.")));
      this.pending.clear();
    };
  }

  transcribe(
    audio: Float32Array,
    options: { modelId: string; language: string; onEvent?: (event: EngineEvent) => void }
  ): Promise<string> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onEvent: options.onEvent });
      const buffer = audio.buffer.slice(audio.byteOffset, audio.byteOffset + audio.byteLength);
      this.worker.postMessage(
        {
          type: "transcribe",
          id,
          audio: buffer,
          modelId: options.modelId,
          language: options.language
        },
        [buffer]
      );
    });
  }

  warmup(
    modelId: string,
    onEvent?: (event: EngineEvent) => void
  ): Promise<void> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, {
        resolve: () => resolve(),
        reject,
        onEvent
      });
      this.worker.postMessage({ type: "warmup", id, modelId });
    });
  }

  dispose(): void {
    this.pending.forEach((request) => request.reject(new Error("Speech engine closed.")));
    this.pending.clear();
    this.worker.terminate();
  }
}
