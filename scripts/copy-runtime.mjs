import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import path from "node:path";

const sourceDir = path.join(process.cwd(), "node_modules", "onnxruntime-web", "dist");
const targetDir = path.join(process.cwd(), "public", "ort");
await rm(targetDir, { recursive: true, force: true });
await mkdir(targetDir, { recursive: true });

// Cloudflare Pages rejects individual files over 25 MiB. The asyncify runtime is
// 26 MB uncompressed, so ship the loader plus a gzipped binary that the worker
// expands in memory before ORT initializes. The browser keeps a runtime cache.
await copyFile(
  path.join(sourceDir, "ort-wasm-simd-threaded.asyncify.mjs"),
  path.join(targetDir, "ort-wasm-simd-threaded.asyncify.mjs")
);
const wasm = await readFile(path.join(sourceDir, "ort-wasm-simd-threaded.asyncify.wasm"));
const gz = gzipSync(wasm, { level: 9 });
await writeFile(path.join(targetDir, "ort-wasm-simd-threaded.asyncify.wasm.gz"), gz);
console.log(`On-device runtime assets copied (wasm ${(wasm.length / 1048576).toFixed(1)} MB, gzip ${(gz.length / 1048576).toFixed(1)} MB).`);
