import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  resolve: {
    // Use ONNX Runtime's external-WASM build instead of the bundle that
    // inlines the 26 MB asyncify runtime. The worker points at /ort/.
    conditions: ["onnxruntime-web-use-extern-wasm"]
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png", "icons/*.png"],
      manifest: {
        name: "Talk2Me — Offline Voice to Text",
        short_name: "Talk2Me",
        description:
          "A private, offline voice studio. Speak and get clean text you can save, export, or paste into any app.",
        id: "/",
        start_url: "/?source=pwa",
        scope: "/",
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
        orientation: "any",
        background_color: "#f7f3ec",
        theme_color: "#171321",
        lang: "en",
        dir: "ltr",
        categories: ["productivity", "utilities", "business"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ],
        screenshots: [
          {
            src: "/screenshots/desktop-studio.png",
            sizes: "1280x800",
            type: "image/png",
            form_factor: "wide",
            label: "Talk2Me voice studio"
          },
          {
            src: "/screenshots/mobile-library.png",
            sizes: "780x1688",
            type: "image/png",
            form_factor: "narrow",
            label: "Talk2Me transcript library"
          }
        ],
        shortcuts: [
          {
            name: "New dictation",
            short_name: "New dictation",
            description: "Open Talk2Me and start a fresh transcript",
            url: "/?action=new",
            icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }]
          },
          {
            name: "Library",
            short_name: "Library",
            description: "Browse saved transcripts",
            url: "/?view=library",
            icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }]
          }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json}"],
        globIgnores: ["**/assets/*.wasm"],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: "/index.html",
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /\.wasm(\.gz)?$/.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "talk2me-runtime-wasm",
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/(huggingface\.co|.*\.huggingface\.co|.*\.hf\.co|cdn-lfs\.huggingface\.co)\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "talk2me-voice-models",
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          },
          {
            urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "talk2me-engine-assets",
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      },
      devOptions: { enabled: false }
    })
  ],
  worker: { format: "es" },
  server: { host: "0.0.0.0", port: 5173 },
  preview: { host: "0.0.0.0", port: 4173 }
});
