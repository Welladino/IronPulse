# Run IronPulse locally

## Start

```bash
npm install
```

```bash
npm run dev
```

It opens on <http://localhost:3000>.

## Three ways in

- **Demo:** "Try the demo" on the landing page. Sample data, canned coach replies, nothing saved to a sheet. Good for UI work.
- **Development without a sheet:** in development the sign-in screen offers "Development: continue without a sheet". Data stays in the browser. AI features don't work, because they need a script.
- **Your real sheet:** sign in as a user would. The script only sends sessions to addresses it trusts, so add `localhost` to yours first:
  1. Open your sheet → Extensions → Apps Script → Project Settings → Script Properties.
  2. Add `ALLOWED_ORIGIN` = `http://localhost:3000`. Several addresses can be listed with commas.
  3. Sign in from the local app.

## Before you push

Run the checks in [checks and tests](checks-and-tests.md). Check UI changes at desktop (1440×900) and phone (390×844) sizes, in both Sun and Night themes. Phone layouts apply below 768px (`useIsPhone()`).

## Conventions

- Buttons: `primary` (lime) for the main action, `danger` for a final delete or sign-out, `danger-ghost` for small deletes in rows.
- Gym terms in UI text: wrap them in `<TermText>` or `<Term>` so they link to the glossary.
- Plain, short sentences in UI copy.
- Larger UI changes get a mockup in `docs/planning/research/mockups/` first.
