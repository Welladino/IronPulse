# Deploy the website

The site is hosted on Netlify as static files, built from the `main` branch on GitHub (`Welladino/IronPulse`).

## How it deploys

Pushing to `main` starts a Netlify build automatically. Settings in Netlify:

| Setting | Value |
|---|---|
| Base directory | (empty) |
| Build command | `npm test && npm run build` (set in `netlify.toml`, which overrides the Netlify UI) |
| Publish directory | `dist` |
| Functions directory | (empty) |

A failing test stops the deploy, and the live site stays on the last good version. `netlify.toml` also sets Node 22, the single-page redirect (every path loads `index.html`) and the security headers. No environment variables are needed.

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
- **Theme script hash:** if you edit the inline script in `index.html`, update its `sha256-…` in `netlify.toml`. The build and `npm test` both check this.
- **A new outside host:** if the app starts fetching from or loading images from a new address, add it to the CSP in `netlify.toml`, or the browser blocks it.

## Changing the site's address

The script only sends sessions to `APP_ORIGIN` in `Code.gs`. A new address needs a new `Code.gs` for every user (see [script updates](script-updates.md)), or each user adds it to `ALLOWED_ORIGIN`.
