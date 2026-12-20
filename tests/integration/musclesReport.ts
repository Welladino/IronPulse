/* Every movement's muscles as a CSV, for checking them by eye: npm run muscles:report
 * No key or network needed: uses the shipped catalogue. Writes tests/integration/output/exercise-muscles.csv
 * (git-ignored): direct, indirect and stabiliser muscles from lib/muscles.ts, sorted by pattern and name, then a count
 * of movements that work each muscle directly. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FUNCTIONAL_EXERCISES } from "../../src/data/functionalExercises";
import { exerciseTags } from "../../src/lib/exerciseTags";
import { MUSCLES, muscleUse } from "../../src/lib/muscles";
import type { ExerciseDBItem } from "../../src/types";
import { OUT_DIR, ROOT } from "./harness";

const library = [...JSON.parse(readFileSync(join(ROOT, "public/catalogue/gym-v1.json"), "utf8")) as ExerciseDBItem[], ...JSON.parse(readFileSync(join(ROOT, "public/catalogue/yoga-v1.json"), "utf8")) as ExerciseDBItem[], ...FUNCTIONAL_EXERCISES];
const rows = library
  .filter((ex) => exerciseTags(ex).tier !== "skip")
  .map((ex) => ({ ex, u: muscleUse(ex), t: exerciseTags(ex) }))
  .sort((a, b) => a.u.pattern.localeCompare(b.u.pattern) || a.ex.name.localeCompare(b.ex.name));
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = [
  "pattern,tier,name,direct,indirect,stabilisers,library primary,library secondary,id",
  ...rows.map(({ ex, u, t }) => [u.pattern, t.tier, ex.name, u.direct.join(" "), u.indirect.join(" "), u.stabilisers.join(" "), ex.primaryMuscles.join(" "), (ex.secondaryMuscles ?? []).join(" "), ex.id].map(cell).join(",")),
].join("\n");
mkdirSync(OUT_DIR, { recursive: true });
const file = join(OUT_DIR, "exercise-muscles.csv");
writeFileSync(file, csv + "\n");
for (const m of MUSCLES) {
  const n = rows.filter((r) => r.u.direct.includes(m.id)).length;
  const s = rows.filter((r) => r.u.stabilisers.includes(m.id)).length;
  console.log(`${m.label.padEnd(18)} ${String(n).padStart(4)} direct  ${String(s).padStart(4)} as stabiliser`);
}
console.log(`Saved: ${file}`);
