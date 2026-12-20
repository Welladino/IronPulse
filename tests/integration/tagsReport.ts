/* Every movement's tags as a CSV, for checking them by eye: npm run tags:report
 * No key or network needed: uses the shipped catalogue. Writes tests/integration/output/exercise-tags.csv
 * (git-ignored), sorted by family, then staples first, then muscle and name. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FUNCTIONAL_EXERCISES } from "../../src/data/functionalExercises";
import { exerciseTags } from "../../src/lib/exerciseTags";
import type { ExerciseDBItem } from "../../src/types";
import { OUT_DIR, ROOT } from "./harness";

const library = [...JSON.parse(readFileSync(join(ROOT, "public/catalogue/gym-v1.json"), "utf8")) as ExerciseDBItem[], ...JSON.parse(readFileSync(join(ROOT, "public/catalogue/yoga-v1.json"), "utf8")) as ExerciseDBItem[], ...FUNCTIONAL_EXERCISES];
const tierRank = { staple: 0, niche: 1, skip: 2 };
const rows = library
  .map((ex) => ({ ex, t: exerciseTags(ex) }))
  .sort((a, b) => a.t.family.localeCompare(b.t.family) || tierRank[a.t.tier] - tierRank[b.t.tier] || a.t.muscle.localeCompare(b.t.muscle) || a.ex.name.localeCompare(b.ex.name));
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const csv = [
  "family,tier,role,measure,muscle,joints,name,equipment,category,id",
  ...rows.map(({ ex, t }) => [t.family, t.tier, t.role, t.measure, t.muscle, t.joints.join(" "), ex.name, ex.equipment ?? "body only", ex.category, ex.id].map(cell).join(",")),
].join("\n");
mkdirSync(OUT_DIR, { recursive: true });
const file = join(OUT_DIR, "exercise-tags.csv");
writeFileSync(file, csv + "\n");
const count = (k: "tier" | "measure" | "role") => Object.entries(rows.reduce<Record<string, number>>((m, { t }) => ((m[t[k]] = (m[t[k]] ?? 0) + 1), m), {})).map(([v, n]) => `${v} ${n}`).join(", ");
console.log(`${rows.length} movements · ${count("tier")} · ${count("measure")} · ${count("role")}`);
console.log(`Saved: ${file}`);
