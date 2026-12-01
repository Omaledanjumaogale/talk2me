/// <reference lib="webworker" />
import { Tensor, env, pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

env.allowLocalModels = false;
env.useBrowserCache = true;
type WasmRuntime = {
  numThreads?: number;
  wasmPaths?: string | { wasm?: string; mjs?: string };
  wasmBinary?: ArrayBufferLike | Uint8Array;
};
const wasm = (env.backends.onnx as { wasm?: WasmRuntime }).wasm;
const runtimeBase = new URL("/", self.location.origin);
if (wasm) {
  wasm.numThreads = 1;
  // Workers do not get the library's automatic local-path detection, which
  // otherwise points at a CDN. Keep the runtime on this origin so the service
  // worker can cache it and the engine keeps working offline.
  wasm.wasmPaths = {
    mjs: new URL("ort/ort-wasm-simd-threaded.asyncify.mjs", runtimeBase).href
  };
}

let runtimeReady: Promise<void> | null = null;

async function ensureRuntime(): Promise<void> {
  if (!wasm || wasm.wasmBinary) return;
  if (!runtimeReady) {
    runtimeReady = (async () => {
      // The asyncify binary is 26 MB, above Cloudflare Pages' 25 MiB per-file
      // limit. Fetch the gzipped copy and expand it here before ORT starts.
      const response = await fetch(new URL("ort/ort-wasm-simd-threaded.asyncify.wasm.gz", runtimeBase));
      if (!response.ok || !response.body) {
        throw new Error(`The voice engine could not download (HTTP ${response.status}).`);
      }
      const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
      const binary = await new Response(stream).arrayBuffer();
      wasm.wasmBinary = new Uint8Array(binary);
    })().catch((error) => {
      runtimeReady = null;
      throw error;
    });
  }
  return runtimeReady;
}

let loadedModel = "";
let transcriber: AutomaticSpeechRecognitionPipeline | null = null;

type TranscribeRequest = {
  type: "transcribe";
  id: number;
  audio: ArrayBuffer;
  modelId: string;
  language: string;
};

type WarmupRequest = { type: "warmup"; id: number; modelId: string };
type Request = TranscribeRequest | WarmupRequest;

function post(message: Record<string, unknown>): void {
  self.postMessage(message);
}

async function getPipeline(modelId: string, id: number): Promise<AutomaticSpeechRecognitionPipeline> {
  if (transcriber && loadedModel === modelId) return transcriber;
  if (transcriber) {
    await transcriber.dispose();
    transcriber = null;
    loadedModel = "";
  }

  post({ type: "status", id, stage: "loading", progress: 0, detail: "Warming up the on-device engine…" });
  await ensureRuntime();

  transcriber = await pipeline("automatic-speech-recognition", modelId, {
    dtype: "q8",
    device: "wasm",
    progress_callback: (progress: {
      status?: string;
      progress?: number;
      file?: string;
      loaded?: number;
      total?: number;
    }) => {
      if (progress.status === "progress") {
        const pct = typeof progress.progress === "number" ? progress.progress : 0;
        post({
          type: "status",
          id,
          stage: "loading",
          progress: pct,
          file: progress.file ?? "",
          detail:
            pct >= 100
              ? "Finishing the engine…"
              : `Downloading ${progress.file ? progress.file.split("/").pop() : "speech model"} — ${Math.round(pct)}%`
        });
      } else if (progress.status === "done") {
        post({ type: "status", id, stage: "loading", progress: 100, detail: "Finishing the on-device engine…" });
      }
    }
  });

  loadedModel = modelId;
  post({ type: "status", id, stage: "ready", progress: 100, detail: "Engine cached and ready." });
  return transcriber;
}

async function detectLanguage(
  engine: AutomaticSpeechRecognitionPipeline,
  audio: Float32Array
): Promise<string | null> {
  const generation = engine.model.generation_config as {
    is_multilingual?: boolean;
    lang_to_id?: Record<string, number>;
    decoder_start_token_id?: number;
  };
  if (!generation?.is_multilingual || !generation.lang_to_id) return null;

  const modelConfig = engine.model.config as { decoder_start_token_id?: number };
  const start = generation.decoder_start_token_id ?? modelConfig.decoder_start_token_id;
  if (typeof start !== "number") return null;

  // 12 s is plenty for language detection and much faster than 30 s.
  const sample = audio.subarray(0, Math.min(audio.length, 12 * 16000));
  const inputs = await engine.processor(sample);
  const decoder_input_ids = new Tensor("int64", BigInt64Array.from([BigInt(start)]), [1, 1]);
  const output = (await engine.model({
    input_features: inputs.input_features,
    decoder_input_ids
  })) as { logits?: Tensor } | Tensor;

  const logits = (output as { logits?: Tensor }).logits ?? (output as Tensor);
  const scores = logits.data as Float32Array;
  let bestCode: string | null = null;
  let bestScore = -Infinity;
  for (const [token, id] of Object.entries(generation.lang_to_id)) {
    const score = scores[id];
    if (typeof score === "number" && score > bestScore) {
      bestScore = score;
      bestCode = token.replace(/^<\||\|>$/g, "");
    }
  }
  return bestCode;
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const message = event.data;

  try {
    if (message.type === "warmup") {
      await getPipeline(message.modelId, message.id);
      post({ type: "ready", id: message.id });
      return;
    }

    const engine = await getPipeline(message.modelId, message.id);
    post({ type: "status", id: message.id, stage: "transcribing", progress: 100, detail: "Listening closely…" });

    const audio = new Float32Array(message.audio);
    let language = message.language;
    if (!language || language === "auto") {
      post({ type: "status", id: message.id, stage: "transcribing", progress: 100, detail: "Listening for the language…" });
      try {
        language = (await detectLanguage(engine, audio)) ?? "en";
      } catch {
        language = "en";
      }
      post({
        type: "status",
        id: message.id,
        stage: "transcribing",
        progress: 100,
        detail: `Detected ${language.toUpperCase()} — writing it down…`
      });
    }
    const options: Record<string, unknown> = {
      task: "transcribe",
      return_timestamps: false
    };
    // Only engage the sliding-window chunker for genuinely long recordings;
    // short clips are transcribed in a single pass for maximum fidelity.
    if (audio.length > 30 * 16000) {
      options.chunk_length_s = 30;
      options.stride_length_s = 5;
    }
    if (language) options.language = language;

    const result = (await engine(audio, options)) as { text?: string } | { text?: string }[];
    const text = Array.isArray(result)
      ? result.map((part) => part.text ?? "").join(" ")
      : result.text ?? "";

    post({ type: "result", id: message.id, text: text.trim() });
  } catch (error) {
    post({
      type: "error",
      id: message.id,
      message:
        error instanceof Error
          ? error.message
          : "The on-device engine could not finish. Try a smaller model or reload the app."
    });
  }
};

export {};
