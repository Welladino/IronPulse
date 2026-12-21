# catalogue/: where exercises come from

Every movement the app knows, and the facts it works out about each one. Depends only on `types.ts` (and `ai/types.ts` for the AI's list format).

| File | What it does |
|---|---|
| `load.ts` | Loads the catalogue, `public/catalogue/exercises-v2.json`, from the site. If that fails, the free-exercise-db CDN plus our movements from the last cached copy; offline, the cached copy. Picture links and display names. |
| `tags.ts` | Tags for every movement, worked out by rules: family (squat, hinge, push…), staple or not, joints loaded, reps or time, main lift or accessory. `npm run tags:report` writes them all to a CSV. |
| `muscles.ts` | 22 finer muscles than the source gives (side delts, rotator cuff, glute medius…), and how each movement works them: directly, as a helper, or as a stabiliser. `npm run muscles:report` writes a CSV. |
| `blocks.ts` | The block a movement goes in (compound, isolation, core, cardio, flexibility, rehab) and its default rest. |
| `equipment.ts` | Which movements fit the athlete's equipment, and which can be done away from the gym. |
| `candidates.ts` | The list sent to the AI: spread evenly over kinds of movement and muscles, each with its tags. Also prehab warm-ups for injuries. |

## Sources and licences

One file holds everything: `public/catalogue/exercises-v2.json`, one movement per line.

- Gym movements: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense), 887 entries, first in the file.
- Our own movements (stabiliser work, band mobility and band stretches): 33 entries at the end, ids starting `ip_`, written by IronPulse. Never rename or reuse an id: workout history points to them.

Refresh the free-exercise-db part with `npm run catalogue:update` (`scripts/update-catalogue.ts`). Details: `docs/runbook/04-features/exercise-catalogue.md`.
