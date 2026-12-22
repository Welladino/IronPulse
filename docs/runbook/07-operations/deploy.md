# Deploy the website

The site is hosted on **Cloudflare**, as a Worker with static files, built from the `main` branch on GitHub (`Welladino/IronPulse`). Live address: `https://ironpulse.ironpulse-b51.workers.dev`.

It moved from Netlify on 18 Dec 2026: Netlify's free plan ran out of monthly credits after a day of deploys, and Cloudflare's free plan has unlimited bandwidth for static files.

## How it deploys

Pushing to `main` starts a Cloudflare build automatically. Settings in Cloudflare (the Worker → **Settings → Build**):

| Setting | Value |
|---|---|
| Build command | `npm test && npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |
| Build variable | `NODE_VERSION` = `22` |

A failing test stops the deploy, and the live site stays on the last good version. `wrangler deploy` reads `wrangler.jsonc`:

- **Static files** from `dist/`. Any unknown path gets `index.html` (`not_found_handling: single-page-application`). `public/_headers` (copied into `dist/` by Vite) sets the security headers on every file.
- **`worker/index.ts`** runs only for `/api/*` (`run_worker_first`). Today that's just `/api/feedback`.
- **The `FEEDBACK` D1 database** (`ironpulse-feedback`), for Settings feedback.
- **Workers Logs** (`observability`): requests that reach the worker and any errors, in the Worker's **Observability** tab. It's set in `wrangler.jsonc` because the file overrides the dashboard on every deploy.

One secret: `SIGNIN_SECRET`, for Sign in with Google's sheet lookup (`worker/signin.ts`). Set it once with `npx wrangler secret put SIGNIN_SECRET` and a random value of 32+ characters (`openssl rand -base64 48`). Changing it forgets every saved link (people then sign in once with the script address or phone link). Without it, the lookup answers 503 and everything else works.

## Preview builds (test a branch before merging)

Every push to a branch other than `main` gets a **preview**: a copy of the site at its own address, while the live site stays as it is. Settings are on the Worker's **Settings → Build**, **Previews Base** tab:

| Setting | Value |
|---|---|
| Builds for Preview branches | On |
| Build command | `npm run build` (`npm test && npm run build` would match production) |
| Preview command | `npx wrangler preview` (open beta in Wrangler 4.176) |

- **Where to find it:** the Worker's **Deployments** tab, with the environment switched from **Production** to **Previews** in the breadcrumb at the top. The build log there has the address.
- **Addresses:** `*-ironpulse.ironpulse-b51.workers.dev` (Settings → Domains → Preview). A branch gets `<branch>-ironpulse.ironpulse-b51.workers.dev`, e.g. `training-intelligence-ironpulse.ironpulse-b51.workers.dev`; use the exact one from the build log. Anyone with the address can open it.
- **Its own feedback database:** `wrangler preview` refuses to run without a `previews` block in `wrangler.jsonc`, so previews don't touch production. Previews use `ironpulse-feedback-preview` (created 21 Dec 2026); the worker makes its table on first use.
- **Signing in on a preview:** your sheet's script only signs in to the live address (`APP_ORIGIN` in `Code.gs`). Add the preview address to the `ALLOWED_ORIGIN` script property in *your* sheet's Apps Script (**Project Settings → Script properties**), comma-separated with any others, no trailing slash. Other users' sheets are unaffected.

## Setting it up from scratch

Cloudflare's dashboard; the Cloudflare tools Claude has can't reach this account.

1. **Workers & Pages → Create → Import a repository**, and pick `Welladino/IronPulse`. Cloudflare asks to install its GitHub app on the repo.
2. **Project name:** `ironpulse` (must match `name` in `wrangler.jsonc`). Fill in the build settings from the table above.
3. **Storage & Databases → D1 → Create database**, named `ironpulse-feedback`. Copy its **Database ID** into `database_id` in `wrangler.jsonc` and push. The worker makes the `feedback` table on the first message.
4. Leave **Web Analytics off**: its script would be blocked by the CSP anyway.
5. Set `APP_ORIGIN` in `apps-script/Code.gs` to the site's address. See [Changing the site's address](#changing-the-sites-address).

## Before pushing

```bash
npx tsc --noEmit --noUnusedLocals --noUnusedParameters
```

```bash
npm run build
```

```bash
npm test
```

## Things that break a deploy

- **Theme script hash:** if you edit the inline script in `index.html`, update its `sha256-…` in `public/_headers`. The build and `npm test` both check this.
- **A new outside host:** if the app starts fetching from or loading images from a new address, add it to the CSP in `public/_headers`, or the browser blocks it.
- **The feedback database ID:** `wrangler.jsonc` must hold the real `database_id` of `ironpulse-feedback`, or `wrangler deploy` fails. Preview builds need the `previews` block with `ironpulse-feedback-preview`'s ID, or `wrangler preview` fails.

## Feedback (D1)

Settings has a **Send feedback** page. It posts the message and an optional email as JSON to `/api/feedback` (`src/data/feedback.ts`). `worker/index.ts` checks it (POST from the site's own origin, message 1–4,000 characters, email up to 200, the hidden `website` honeypot empty) and adds a row to the `feedback` table: `id`, `created_at`, `message`, `email`.

Read messages in Cloudflare: **Storage & Databases → D1 → ironpulse-feedback → Console**, and run:

```sql
SELECT * FROM feedback ORDER BY id DESC;
```

There are no email alerts, so check now and then. D1's free plan covers far more than feedback needs. Locally (`npm run dev`) sending fails, because Vite has no `/api`; `npx wrangler dev` after `npm run build` runs the worker locally with a local database.

## Changing the site's address

The script only sends sessions to `APP_ORIGIN` in `Code.gs`. A new address needs a new `Code.gs` for every user (see [script updates](script-updates.md)), or each user adds it to `ALLOWED_ORIGIN`.
