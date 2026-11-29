import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    // Keep ONNX Runtime's external-WASM build instead of the bundle that
    // inlines the 26 MB asyncify runtime. The worker points at /ort/.
    conditions: ["onnxruntime-web-use-extern-wasm"]
  },
  plugins: [sveltekit()],
  worker: {
    format: "es"
  }
});
