# Talk2Me

**Speak. It’s written.**

Talk2Me is an installable, offline-first voice studio for desktop and mobile. Tap the mic, talk naturally, and watch clean editable text appear. Everything is transcribed on your device with Whisper — no account required, no audio leaving the room, and optional text-only sync when you want your notes on another screen.

> An independent, open-source tribute to [Handy](https://github.com/cjpais/Handy), rebuilt as a cross-platform installable web app.

**Live app:** [talk2me-6d4.pages.dev](https://talk2me-6d4.pages.dev/) · **Custom domain:** `talk2me.ewinproject.org` (activation pending one DNS record) · **Source:** [github.com/Omaledanjumaogale/talk2me](https://github.com/Omaledanjumaogale/talk2me)

![Talk2Me voice studio on desktop](docs/desktop-studio.png)

<p align="center">
  <img src="docs/mobile-studio.png" alt="Talk2Me studio on a phone" width="30%" />
  <img src="docs/mobile-library.png" alt="Talk2Me transcript library on a phone" width="30%" />
  <img src="docs/mobile-settings.png" alt="Talk2Me settings on a phone" width="30%" />
</p>

---

## Why Talk2Me

- **Private by architecture.** Audio is decoded and transcribed in a Web Worker on your device.
- **Offline after setup.** The app shell, speech engine, and voice model are cached locally.
- **Installable everywhere.** Add it to your home screen or desktop from the browser — no app store.
- **A real writing surface.** Edit the transcript, save notes, search your archive, and export Markdown or DOCX.
- **Your notes, on your screens — if you want.** Create an optional account to sync text notes and the current draft between the web app and every installed copy.
- **Made to fit your day.** A desktop picture-in-picture widget, a floating capture bubble, and a mobile quick-record bar.
- **Open and extensible.** Three Whisper model sizes, 16 language presets plus auto-detect, and an optional native typing bridge.

---

## What you can do

| | |
|---|---|
| **Dictate** | Record from the microphone, or transcribe an existing audio file. |
| **Edit** | Fix a word, rewrite a paragraph, or start from a blank page. |
| **Save** | Notes persist in IndexedDB with a localStorage fallback. Drafts save automatically. |
| **Find** | Search every transcript, filter by date or length, and reopen any note. |
| **Export** | Download a polished Markdown or Word (`.docx`) file with title, date, word count, and duration. |
| **Send** | Copy the transcript, use the mobile share sheet, or let the optional desktop bridge type it into another app. |
| **Sync** | Sign in to carry text notes and your draft across browsers and installed copies. Audio never syncs. |
| **Manage** | See active devices, revoke sessions, and delete your cloud account from the built-in dashboard. |
| **Minimize** | Collapse into an on-screen bubble, or keep a small always-on-top capture window on desktop. |

---

## Install Talk2Me

Talk2Me is a [Progressive Web App](https://web.dev/explore/progressive-web-apps). The same build installs on Windows, macOS, Linux, Android, iPhone, and iPad.

### Desktop (Chrome, Edge, Brave)

1. Open [talk2me-6d4.pages.dev](https://talk2me-6d4.pages.dev/) in your browser. Once the custom domain is active, use [talk2me.ewinproject.org](https://talk2me.ewinproject.org) instead.
2. Click the **install icon** in the address bar, or open the browser menu and choose **Install Talk2Me**.
3. Launch it from your desktop or app menu. It opens in its own window and keeps working offline.

### iPhone and iPad (Safari)

1. Open the app in Safari.
2. Tap **Share** → **Add to Home Screen**.
3. Launch it from the home screen for a full-screen, app-like experience.

### Android (Chrome)

1. Open the app in Chrome.
2. Tap **Install app** or **Add to Home screen**.
3. Launch it from your home screen or app drawer.

> Installation requires **HTTPS** (or `localhost` for development). The first time you prepare the engine, the browser downloads the Whisper model. After that, the model is cached and the studio works offline.

---

## Run it locally

**Requirements:** Node.js 22+ and a modern browser with WebAssembly and MediaRecorder support.

```bash
npm install
npm run dev
```

Open the URL the SvelteKit dev server prints — usually `http://localhost:5173`.

### Production build

```bash
npm run build
npm run preview
```

`npm run build` type-checks the SvelteKit project, copies the ONNX Runtime WASM assets into `static/ort/`, and produces the installable PWA in `dist/`. Serve that folder over HTTPS.

### Useful scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the development server. |
| `npm run build` | Type-check and build the production PWA. |
| `npm run preview` | Preview the production build locally. |
| `npm run check` | Run Svelte and TypeScript diagnostics without emitting files. |
| `npm run assets` | Copy the ONNX Runtime WASM runtime into `static/ort/`. |
| `npm run icons` | Regenerate app icons from the source logo. |
| `npm run dev:cloud` | Build and run Pages Functions + local D1 on port 8788. |
| `npm run db:migrate:local` | Apply D1 migrations to the local database. |
| `npm run db:migrate` | Apply D1 migrations to production. |
| `npm run deploy` | Build and deploy to Cloudflare Pages. |

---

## Optional accounts and text sync

Talk2Me is fully usable without an account. Everything below is opt-in.

1. Open **Account** in the sidebar or mobile bar and choose **Create account**.
2. Pick a display name, email, and a password of at least 8 characters.
3. Notes and the current draft sync automatically when you are online. **Audio is never uploaded.**
4. Sign in on another browser or installed copy with the same email and password. Your text notes and draft follow you.
5. Use **Account → Your devices** to revoke a session, or **Delete account** to remove the cloud copy.

**How sync behaves**

- Only text is stored in the cloud: note title, text, timestamps, duration, language, and model label, plus the current draft.
- Conflicts use last-write-wins by note `updatedAt`; deletions use tombstones so a removed note does not come back from another device.
- A draft only moves when it is newer on the other device. Empty drafts never overwrite a real one.
- The local library remains available offline and after signing out. Deleting the cloud account leaves local notes under your control.
- Passwords are salted and hashed with PBKDF2-SHA-256 (100,000 iterations, the Workers WebCrypto maximum); sessions live in an HttpOnly cookie.
- There is currently no email verification or password reset. Keep your password safe, and use a password manager.

Read the full [privacy policy](https://talk2me-6d4.pages.dev/privacy) or the [self-hosting guide](docs/DEPLOY.md).

---

## How the offline engine works

```text
Microphone ──┐
             ├──► Web Audio decode (16 kHz mono) ──► Web Worker
Audio file ──┘                                         │
                                                       ▼
                                      Transformers.js + Whisper ONNX
                                                       │
                                                       ▼
                                           Editable transcript + notes
```

- Recording uses segmented `MediaRecorder`, so long thoughts are not held in one fragile blob.
- Audio is decoded to 16 kHz mono, the sample rate Whisper expects.
- Whisper runs in a dedicated worker through `@huggingface/transformers` and ONNX Runtime Web (WASM, q8).
- The ONNX runtime is served from the app itself at `/ort/`; model files are fetched from Hugging Face once, then cached.
- The PWA service worker precaches the app shell and uses runtime caches for the model and WASM assets.

**Audio is never uploaded.** The only network requests are for the static app, the first model download, and — only if you sign in — the text-only sync API. No audio, contacts, analytics, or advertising data is sent anywhere. Without an account, transcripts never leave the device either.

### Models

| Model | Approx. download | Best for |
|---|---|---|
| **Tiny** | ~45 MB | Phones, quick notes, the fastest start |
| **Base** | ~85 MB | A better balance of speed and accuracy |
| **Small** | ~250 MB | The most accurate results on a capable laptop |

You can switch models later in **Settings → Voice engine**. Each model is cached separately.

### Languages

Whisper is multilingual. Talk2Me offers **Auto-detect** plus English, Spanish, French, German, Italian, Portuguese, Dutch, Hindi, Arabic, Chinese, Japanese, Korean, Swahili, Yoruba, Hausa, and Igbo presets. Auto-detect identifies the spoken language from the model’s language tokens before transcription; picking a language explicitly skips that check and can be faster.

---

## Typing into other apps

Browsers are intentionally sandboxed and **cannot type directly into another operating-system application**. Talk2Me gives you honest, useful options:

1. **Copy / Type anywhere** — copies the transcript. Paste it into any field with `Ctrl+V` / `⌘V`.
2. **Mobile share sheet** — send the text to Messages, Mail, Notes, or another app.
3. **Optional desktop bridge** — a native shell (Tauri, Electron, etc.) can expose a small JavaScript bridge. When present, Talk2Me sends the transcript to it instead of the clipboard.

The bridge contract is deliberately tiny:

```ts
interface Talk2MeDesktopBridge {
  typeText(text: string): Promise<{ ok: boolean; method: string }>;
  hideWindow?(): Promise<void>;
  platform?: string;
}

window.talk2meDesktop = {
  async typeText(text) {
    // Use the OS accessibility / input APIs in your native shell.
    // Return { ok: true, method: "accessibility" } on success.
    return { ok: true, method: "accessibility" };
  },
  async hideWindow() {
    // Optional: return focus to the previous app.
  },
  platform: "windows"
};
```

If the bridge throws or returns `{ ok: false }`, Talk2Me falls back to the clipboard automatically. The bridge is entirely optional; the web app is fully usable without it.

---

## The widget and quick capture

- **Desktop:** the recorder’s picture-in-picture button opens a compact capture window using the Document Picture-in-Picture API where available. If the browser does not support it, the in-app floating panel is used.
- **Any screen:** the floating bubble minimizes the studio into an on-screen button. Tap it to reopen quick capture.
- **Mobile:** the bottom bar keeps **Studio**, **Library**, **Account**, **Settings**, and a central record button one thumb-tap away. The floating bubble is hidden on small screens to keep the writing surface clear.
- **Quick capture** shows the live timer, transcript, and one-tap **Copy**, **Paste**, and **Studio** actions.

> Operating-system home-screen widgets are not available to web apps on iOS or Android. Talk2Me’s installed app, floating bubble, and quick-capture panel cover the same “always within reach” workflow without pretending otherwise.

---

## Privacy

- Audio never leaves the device. It is decoded and transcribed locally by Whisper.
- Without an account, notes live only in your browser’s IndexedDB (with a localStorage fallback).
- If you create an account, only text notes and the current draft sync. No audio, contacts, or files are uploaded.
- There are no analytics scripts, advertising pixels, or third-party trackers.
- Passwords are stored as salted PBKDF2-SHA-256 hashes; sessions use an HttpOnly, SameSite cookie.
- You can revoke devices and delete your cloud account from **Account**. Local notes remain until you clear them.
- Clearing site data removes local notes and cached models. Export anything you want to keep first.
- The app uses the microphone only after you press record or choose an audio file.

The complete policy is at [talk2me-6d4.pages.dev/privacy](https://talk2me-6d4.pages.dev/privacy).

---

## Project map

```text
src/
  App.tsx                 App state, recording flow, notes, exports
  components/
    StudioView.tsx        Hero, recorder, editor, recent notes
    RecorderCard.tsx      Mic, timer, live levels, file upload
    EditorCard.tsx        Editable title + transcript, save/export
    LibraryView.tsx       Search, filters, note cards
    SettingsView.tsx      Models, language, appearance, typing
    Widget.tsx            Quick-capture panel and floating bubble
    Onboarding.tsx        First-run welcome and model setup
    InstallDialog.tsx     Install instructions
    AccountView.tsx       Account dashboard, devices, sync status
    AuthDialog.tsx        Sign in / create account modal
  hooks/
    useCloudSync.ts       Session bootstrap, debounced sync, auth actions
  lib/
    audio.ts              MediaRecorder capture + 16 kHz decoding
    stt.ts                Worker client and progress events
    db.ts                 IndexedDB note persistence
    settings.ts           Local preferences
    export.ts             Markdown and DOCX generation
    clipboard.ts          Clipboard, share sheet, native bridge
    cloud.ts              Typed client for the sync API
    sync.ts               Note/draft merge rules
    tombstones.ts         Deletion markers for multi-device sync
  workers/
    whisper.worker.ts     Whisper pipeline, language detection, local WASM paths
  styles.css              Design system, responsive layouts, dark theme
functions/
  api/[[path]].ts         Pages Functions entry point
  _lib/server.ts          Auth, sessions, sync, and account API
migrations/
  0001_init.sql           D1 schema for users, sessions, notes, drafts
public/
  logo-mark.svg           App logo
  icons/                  Installable PWA icons
  ort/                    Local ONNX Runtime WASM (copied at build time)
  privacy.html            Plain-language privacy policy
  _headers                CSP, HSTS, and cache headers for Pages
scripts/
  copy-runtime.mjs        Copies the WASM runtime
  make-icons.mjs          Generates PNG icons from the logo
```

### Design

Talk2Me uses a warm editorial palette — cream, ink, coral, iris, butter, and mint — with **Fraunces** for display type and **Manrope** for the interface. The layout adapts from a three-column desktop studio to a single-column phone workspace with a fixed thumb bar. Light, dark, and system themes are supported, along with reduced-motion preferences.

---

## Deploy your own

Talk2Me is a static PWA plus a small Cloudflare Pages Functions API and a D1 database. The studio works without the API;
accounts and sync are what need D1.

```bash
npm install
npm run build
npx wrangler d1 create talk2me-db
# put the returned database_id into wrangler.toml
npx wrangler d1 migrations apply talk2me-db --remote
npx wrangler pages project create talk2me --production-branch main
npm run deploy
```

The repository includes `.github/workflows/deploy.yml` for push-to-main deploys, plus a complete
[Cloudflare deployment guide](docs/DEPLOY.md) covering bindings, custom domains, troubleshooting, and security headers.

---

## Browser support

| Browser | Status |
|---|---|
| Chrome / Edge / Brave (desktop) | Recommended. Installable PWA, Document PiP where supported. |
| Chrome (Android) | Recommended. Installable, microphone, share sheet. |
| Safari (iOS / iPadOS) | Installable via Add to Home Screen. Document PiP is not supported; the in-app widget is used. |
| Firefox | Core recording and transcription work; installation and some PWA features depend on platform support. |

A secure context (HTTPS or localhost) is required for microphone access and service workers.

---

## Attribution

Talk2Me is an independent project inspired by **Handy** by CJ Pais, which is released under the MIT License. Handy’s original desktop architecture and product ideas were the starting point; this project is a new installable web implementation focused on mobile and desktop PWA use.

Built with:

- [Whisper](https://github.com/openai/whisper) by OpenAI — speech recognition models
- [Transformers.js](https://github.com/huggingface/transformers.js) by Hugging Face — on-device inference
- [ONNX Runtime Web](https://onnxruntime.ai/) by Microsoft — WASM execution
- [SvelteKit](https://svelte.dev/docs/kit) and [Svelte 5](https://svelte.dev/) — application framework and reactive UI
- [Vite](https://vite.dev/) — development server and production bundler
- [docx](https://docx.js.org/) — Word document generation
- [Lucide](https://lucide.dev/) — icons
- [Fraunces](https://fonts.google.com/specimen/Fraunces) and [Manrope](https://fonts.google.com/specimen/Manrope) — typefaces

Model files are downloaded from the [Hugging Face Hub](https://huggingface.co/) and remain subject to their respective model licenses.

---

## License

MIT. See [LICENSE](LICENSE).

Talk2Me is not affiliated with or endorsed by CJ Pais or the Handy project.
