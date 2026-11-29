import { copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const sourceDir = path.join(process.cwd(), "node_modules", "onnxruntime-web", "dist");
const targetDir = path.join(process.cwd(), "public", "ort");
await rm(targetDir, { recursive: true, force: true });
await mkdir(targetDir, { recursive: true });

for (const file of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) {
  await copyFile(path.join(sourceDir, file), path.join(targetDir, file));
}
console.log("On-device runtime assets copied.");
