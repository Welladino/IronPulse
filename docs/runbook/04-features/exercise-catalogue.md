# Exercise catalogue

The whole catalogue is one file, `public/catalogue/exercises-v2.json`: 887 free-exercise-db movements followed by 33 of our own (ids starting `ip_`: 23 stabiliser movements and 10 band mobility and stretching moves, added 21 Dec 2026), one movement per line. There is no database or new service. The app fetches it from the site's own origin (`loadExerciseDatabase` in `src/catalogue/load.ts`). If that fails it uses the upstream free-exercise-db list plus our movements from the last cached copy, and offline the last cached copy. Original IDs are preserved for existing plans and workout history.

## Sources and media

- Gym: [free-exercise-db](https://github.com/yuhonas/free-exercise-db), JSON under the Unlicense (887 entries, retrieved 2026-12-20). Existing relative photo paths are retained but pictures are not bundled; their separate rights are not verified.
- Yoga: dropped on 21 Dec 2026. The Yoga API snapshot, our pose steps and levels were removed. Stretching work comes from the gym catalogue's stretches, mobility drills and foam rolling. See the [mobility and yoga tracks brief](../../planning/research/2026-12-21_mobility-and-yoga-tracks_research.md).
- Original entries have stable `ip_` IDs, equipment, difficulty, original steps and curated muscle, movement and joint tags. No images; links search YouTube for demonstrations (individual videos are not vetted).

## Maintenance

- **Refresh the free-exercise-db movements:** download its `dist/exercises.json`, then `npm run catalogue:update -- path/to/exercises.json` (`scripts/update-catalogue.ts`). It keeps our movements, lists new and removed ids, and stops if an id would disappear (plans and workouts point to ids), unless `--allow-removed`.
- **Add or edit our own movements:** edit their lines at the end of `exercises-v2.json`. Give each a new `ip_` id and a `training` block (direct, indirect and stabiliser muscles, family, reps or time, joints); keep `images` empty. Never rename or reuse an id.
- If a change must not be mixed with copies browsers already hold, rename the file to the next version and change `CATALOGUE_URL` in `load.ts`.
- Run `npm test` and the tag and muscle reports (`npm run tags:report`, `npm run muscles:report`) before deploying. No Apps Script update is necessary for catalogue releases. The muscle and joint tags are planning heuristics, not a clinical assessment.
