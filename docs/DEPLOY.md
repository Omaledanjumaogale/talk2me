# Deploy Talk2Me to Cloudflare Pages

Talk2Me is a static SvelteKit PWA (built with `@sveltejs/adapter-static`) plus a small Cloudflare Pages Functions API backed by D1.
The studio works without the API; accounts and text sync need the D1 binding.

- **App:** Cloudflare Pages (static assets + `/api/*` Functions)
- **Database:** Cloudflare D1 (`talk2me-db`)
- **Domain:** `talk2me.ewinproject.org`

> Audio is always transcribed in the browser. The cloud only receives text notes and the current draft when a user signs in.

## Prerequisites

- Node.js 22 or newer
- A Cloudflare account
- A GitHub account (for the repository and optional Actions deploys)
- Wrangler authenticated locally: `npx wrangler login`

## 1. Install and build

```bash
npm install
npm run build
```

The build runs Svelte and TypeScript checks, copies the ONNX Runtime files, and writes the static SvelteKit PWA to `dist/`.

## 2. Create the D1 database

```bash
npx wrangler d1 create talk2me-db
```

Copy the returned `database_id` into `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "talk2me-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

Apply the schema once:

```bash
npx wrangler d1 migrations apply talk2me-db --remote
```

For local API development, apply the same migrations to the local D1 database:

```bash
npm run db:migrate:local
npm run dev:cloud
```

That serves the built app and Functions at `http://127.0.0.1:8788`.

## 3. Create the Pages project

```bash
npx wrangler pages project create talk2me --production-branch main
```

## 4. Deploy

```bash
npm run deploy
```

The script builds and runs:

```bash
wrangler pages deploy dist --project-name talk2me --branch main
```

Every deploy prints the `*.pages.dev` URL. Open `/api/health` on that URL; it should return `{"ok":true}`.

### Bindings in the dashboard

Wrangler reads the D1 binding from `wrangler.toml`. Confirm it once in the Pages project:

1. Cloudflare dashboard → **Workers & Pages** → **talk2me** → **Settings** → **Bindings**.
2. Add a **D1 database** binding named `DB` pointing to `talk2me-db` for **Production** and **Preview**.
3. Redeploy if you changed bindings.

## 5. Connect the domain

In the Pages project: **Custom domains** → **Set up a custom domain** → `talk2me.ewinproject.org`.

The domain is already attached to the `talk2me` project, but Cloudflare shows **pending** until this record exists in the
`ewinproject.org` zone:

| Type | Name | Target | Proxy | TTL |
|---|---|---|---|---|
| CNAME | `talk2me` | `talk2me-6d4.pages.dev` | Proxied (orange cloud) | Auto |

Add it at **Cloudflare dashboard → ewinproject.org → DNS → Records → Add record**. HTTPS is issued automatically after DNS
resolves. Then open the Pages project's **Custom domains** tab and retry activation if it does not refresh on its own.

A token that can deploy Pages does not necessarily have DNS write access. If the automatic record fails, add the record in the
Cloudflare DNS dashboard instead of retrying the API.

## 6. Continuous deployment with GitHub Actions

The repo includes `.github/workflows/deploy.yml`. Once configured, it builds, applies D1 migrations, and deploys on every push to `main`. Until the secrets below exist, the job exits successfully with a notice instead of failing.

Add two repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | A token with **Account → Cloudflare Pages: Edit**, **Account → D1: Edit**, and **Account → Account Settings: Read** |
| `CLOUDFLARE_ACCOUNT_ID` | Your account ID from `npx wrangler whoami` |

Create the token at **My Profile → API Tokens → Create Token → Custom token**. Do not commit it.

### Native Git integration (alternative)

Cloudflare can also build from GitHub directly: **Workers & Pages → Create → Pages → Connect to Git**, choose the repo,
set the build command to `npm run build`, the output directory to `dist`, and `NODE_VERSION` to `22`.
This requires authorizing the Cloudflare GitHub App for the repository. Use the Actions workflow when you cannot authorize
the app or want migrations to run in CI.

## 7. Verify the deployment

- `https://talk2me-6d4.pages.dev/` loads over HTTPS.
- `https://talk2me.ewinproject.org/` loads after its CNAME record is added.
- The install prompt appears in Chrome/Edge; Safari shows **Add to Home Screen**.
- `/api/health` returns `{"ok":true}`.
- Sign up, save a note, reload, and confirm the note returns.
- Sign in on a second browser and confirm the same note appears.
- Revoke a session from **Account** and confirm that device is signed out.
- Delete a test note and confirm it disappears on the other device after sync.
- Turn off the network and reload: the installed app shell and cached model still work.

## Security notes

- Passwords use PBKDF2-SHA-256 with 100,000 iterations and a random salt. This is the maximum Cloudflare Workers WebCrypto accepts; higher counts fail at runtime.
- Sessions are random, hashed at rest, and delivered in an HttpOnly, SameSite=Lax cookie.
- The API checks same-origin browser requests and caps request bodies at 3 MB.
- `public/_headers` sets CSP, HSTS, frame, referrer, and permissions headers.
- Audio is never uploaded. There is no email verification or password reset yet; say so in support replies.
- For a public launch, add a Cloudflare WAF rate-limiting rule on `/api/auth/*` (for example, 10 requests per minute per IP).

## Troubleshooting

**`D1_ERROR: no such table: users`** — migrations were not applied to the database the Functions are bound to.
Run `npx wrangler d1 migrations apply talk2me-db --remote` and redeploy. For local development, run `npm run db:migrate:local`
then start `npm run dev:cloud`.

**Model download blocked** — check that the CSP in `public/_headers` allows `https://*.hf.co` and `https://cdn.jsdelivr.net`.
The app needs `wasm-unsafe-eval` for ONNX Runtime; do not remove it.

**Stale app after deploy** — the service worker updates on the next visit. Hard-reload once, or close every installed-app window
and reopen. Notes and models live in IndexedDB/Cache Storage and are not removed by an app update.

**429 from Wrangler** — Cloudflare is rate-limiting API calls. Wait a minute and retry one command at a time.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run build` | Type-check, copy WASM assets, build the PWA |
| `npm run deploy` | Build and deploy to production |
| `npm run deploy:preview` | Build and deploy a preview branch |
| `npm run db:migrate` | Apply migrations to remote D1 |
| `npm run db:migrate:local` | Apply migrations to local D1 |
| `npm run dev:cloud` | Build and serve Pages + Functions locally |
| `npx wrangler pages deployment list --project-name talk2me` | List recent deployments |
| `npx wrangler d1 execute talk2me-db --remote --command "SELECT COUNT(*) FROM users"` | Inspect production data |
