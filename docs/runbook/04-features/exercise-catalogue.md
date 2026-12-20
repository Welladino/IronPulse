# Exercise catalogue

The site serves versioned JSON snapshots from `public/catalogue/`: 887 gym movements and 47 yoga poses. The browser merges 23 IronPulse-authored movements from `src/data/functionalExercises.ts`. There is no database or new service. Each asset is fetched first from the site's own origin; its upstream API is attempted only on failure, then the last local cache is used. Original IDs are preserved for existing plans and workout history.

## Sources and media

- Gym: [free-exercise-db](https://github.com/yuhonas/free-exercise-db), JSON under the Unlicense (887-entry CDN snapshot retrieved 2026-12-20). Existing relative photo paths are retained but pictures are not bundled; their separate rights are not verified.
- Yoga: [Yoga API](https://github.com/alexcumplido/yoga-api) repository snapshot `0c5b47bec4bb54c3e9271759fe8e82e09d91657c`. Pose names, IDs, categories and existing image URL references were retained; muscle tags are derived locally. Third-party descriptions and benefits are omitted because their redistribution rights are unclear.
- Original entries have stable `ip_` IDs, equipment, difficulty, original steps and curated muscle, movement and joint tags. No images; links search YouTube for demonstrations (individual videos are not vetted).

## Maintenance

Update snapshots deliberately and increment the asset version in `src/lib/exerciseDb.ts` to avoid stale browser/CDN copies. Preserve IDs, and run offline tests and the muscle/tag reports before deployment. Add further original movements to `functionalExercises.ts`; use existing IDs for existing entries. Do not recycle IDs. No Apps Script update is necessary for catalogue releases. The muscle and joint tags are planning heuristics, not a clinical assessment.
