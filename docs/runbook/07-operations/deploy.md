# Deploy the website

The site is static files, built from the `main` branch on GitHub (`Welladino/IronPulse`). It's hosted on Netlify, and can also run on Cloudflare Pages from the same repo (see [Cloudflare](#cloudflare-fallback-host) below), for example while Netlify's monthly credits are used up.

## How it deploys

Pushing to `main` starts a Netlify build automatically. Settings in Netlify:

| Setting | Value |
|---|---|
| Base directory | (empty) |
| Build command | `npm test && npm run build` (set in `netlify.toml`, which overrides the Netlify UI) |
| Publish directory | `dist` |
| Functions directory | (empty) |

A failing test stops the deploy, and the live site stays on the last good version. `netlify.toml` also sets Node 22 and the single-page redirect (every path loads `index.html`). The security headers are in `public/_headers`, which Vite copies into `dist/` and both Netlify and Cloudflare Pages read. No environment variables are needed.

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

- **"Unrecognized Git contributor":** Netlify's free plan allows one contributor on a private repo. The commit author must be the linked Git account. Link it under the team's Git contributors in Netlify.
- **Theme script hash:** if you edit the inline script in `index.html`, update its `sha256-…` in `public/_headers`. The build and `npm test` both check this.
- **A new outside host:** if the app starts fetching from or loading images from a new address, add it to the CSP in `public/_headers`, or the browser blocks it.

## Cloudflare (fallback host)

A second host for the same site. Netlify's free plan has monthly credits and each production deploy uses some; when they run out, pushes stop reaching the live site until the credits reset. Cloudflare's free plan has unlimited bandwidth for static files.

Cloudflare's setup now makes a **Worker with static files** by default (not a Pages project). `wrangler.jsonc` in the repo tells it to serve `dist/`, with any unknown path getting `index.html`. There's no Worker code. Live address: `https://ironpulse.ironpulse-b51.workers.dev`.

**Set up once** (Cloudflare dashboard; the Cloudflare tools Claude has can't create Workers or Pages projects):

1. **Workers & Pages → Create → Import a repository**, and pick `Welladino/IronPulse`. Cloudflare asks to install its GitHub app on the repo.
2. **Project name:** `ironpulse` (must match `name` in `wrangler.jsonc`). **Build command:** `npm test && npm run build`. **Deploy command:** `npx wrangler deploy`. **Root directory:** the repo root (`/`). There is no output directory field: `wrangler.jsonc` names it.
3. **Build variables:** `NODE_VERSION` = `22`.
4. Leave **Web Analytics off**: its script would be blocked by the CSP anyway.

**Let your script accept it.** In the sheet's Apps Script → Project Settings → Script Properties, add `ALLOWED_ORIGIN` = `https://ironpulse.ironpulse-b51.workers.dev` (no trailing slash; comma-separate several). No redeploy is needed: the script reads it on each sign-in. Sign in once on the new address; the Access tab shows "Signed in … to https://ironpulse….workers.dev".

**What works differently there:**

- `public/_headers` gives the same security headers.
- **Send feedback doesn't work**: it posts to Netlify Forms, which only Netlify accepts. Users see the usual "couldn't send" error.
- Each push to `main` deploys to every connected host.

**Pausing Netlify:** Site configuration → Build & deploy → Continuous deployment → Build settings → Configure → **Stop builds**. The old address keeps serving its last build.

**Going back to Netlify** (for example when its credits reset): nothing to change in the code or the script. Activate builds again, then **Deploys → Trigger deploy**. Keep `ALLOWED_ORIGIN` so both addresses work, or remove it. To stop Cloudflare building, turn off its automatic builds in the Worker's **Settings → Build**, or delete the Worker.

## Changing the site's address

The script only sends sessions to `APP_ORIGIN` in `Code.gs`. A new address needs a new `Code.gs` for every user (see [script updates](script-updates.md)), or each user adds it to `ALLOWED_ORIGIN`.

## Feedback (Netlify Forms)

Settings has a **Send feedback** page. It posts to Netlify Forms (`src/lib/feedback.ts`), and Netlify finds the form from the hidden `<form name="feedback">` in `index.html` when it deploys.

One-time setup in the Netlify dashboard:

1. **Forms → Enable form detection**, then deploy again so Netlify picks up the form.
2. Check **Forms** lists a form called `feedback`.

Read messages under **Forms → feedback**. Email notifications are a paid (Pro) feature, so on the free plan check the dashboard now and then. The free plan covers 100 submissions a month. Spam goes to the Spam tab; the hidden `bot-field` catches simple bots. Locally (`npm run dev`) sending fails, because only Netlify accepts the form.
