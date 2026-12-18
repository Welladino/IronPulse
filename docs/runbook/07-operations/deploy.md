# Deploy the website

The site is static files, built from the `main` branch on GitHub (`Welladino/IronPulse`). It's hosted on Netlify, and can also run on Cloudflare Pages from the same repo (see [Cloudflare Pages](#cloudflare-pages) below), for example while Netlify's monthly credits are used up.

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

## Cloudflare Pages

A second host for the same site. Netlify's free plan has monthly credits and each production deploy uses some; when they run out, pushes stop reaching the live site until the credits reset. Cloudflare Pages' free plan has unlimited bandwidth and about 500 builds a month.

**Set up once** (Cloudflare dashboard; the Cloudflare tools Claude has can't create Pages projects):

1. **Workers & Pages → Create → Pages → Connect to Git**, and pick `Welladino/IronPulse`. Cloudflare asks to install its GitHub app on the repo.
2. **Production branch:** `main`. **Framework preset:** None. **Build command:** `npm test && npm run build`. **Build output directory:** `dist`.
3. **Environment variables:** `NODE_VERSION` = `22`.
4. **Save and Deploy.** The site is at `https://<project-name>.pages.dev`. Name the project `ironpulse` for `ironpulse.pages.dev` if it's free.
5. Leave **Web Analytics off**: its script would be blocked by the CSP anyway.

**Let your script accept it.** In the sheet's Apps Script → Project Settings → Script Properties, add `ALLOWED_ORIGIN` = `https://<project-name>.pages.dev` (comma-separate several). No redeploy is needed: the script reads it on each sign-in. Sign in once on the new address; the Access tab shows "Signed in … to https://….pages.dev".

**What works differently there:**

- `public/_headers` gives the same security headers. Cloudflare serves `index.html` for unknown paths on its own (no `404.html`), so no redirect file is needed.
- **Send feedback doesn't work**: it posts to Netlify Forms, which only Netlify accepts. Users see the usual "couldn't send" error.
- Each push to `main` deploys to both hosts while both are connected.

**Going back to Netlify** (for example when its credits reset): nothing to change in the code or the script. Netlify deploys the latest `main` on its next build (push, or **Deploys → Trigger deploy**). Keep `ALLOWED_ORIGIN` so both addresses work, or remove it. To stop Cloudflare building, pause its deployments (**Settings → Builds → Branch control**) or delete the project.

## Changing the site's address

The script only sends sessions to `APP_ORIGIN` in `Code.gs`. A new address needs a new `Code.gs` for every user (see [script updates](script-updates.md)), or each user adds it to `ALLOWED_ORIGIN`.

## Feedback (Netlify Forms)

Settings has a **Send feedback** page. It posts to Netlify Forms (`src/lib/feedback.ts`), and Netlify finds the form from the hidden `<form name="feedback">` in `index.html` when it deploys.

One-time setup in the Netlify dashboard:

1. **Forms → Enable form detection**, then deploy again so Netlify picks up the form.
2. Check **Forms** lists a form called `feedback`.

Read messages under **Forms → feedback**. Email notifications are a paid (Pro) feature, so on the free plan check the dashboard now and then. The free plan covers 100 submissions a month. Spam goes to the Spam tab; the hidden `bot-field` catches simple bots. Locally (`npm run dev`) sending fails, because only Netlify accepts the form.
