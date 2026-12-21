/* Refresh the free-exercise-db movements in public/catalogue/exercises-v2.json, keeping our own (ids starting "ip_").
 * Run: npm run catalogue:update -- path/to/exercises.json   (a downloaded copy of free-exercise-db's dist/exercises.json)
 * Workout history and plans point to movement ids, so it stops if an id would disappear, unless --allow-removed. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExerciseDBItem } from "../src/types";

const FILE = join(import.meta.dirname, "../public/catalogue/exercises-v2.json");
const args = process.argv.slice(2);
const source = args.find((a) => !a.startsWith("--"));
if (!source) {
  console.error("Give the path of a downloaded free-exercise-db exercises.json.");
  process.exit(2);
}
const read = (p: string) => JSON.parse(readFileSync(p, "utf8")) as ExerciseDBItem[];
const current = read(FILE);
const upstream = read(source).filter((e) => !e.id.startsWith("ip_"));
const ours = current.filter((e) => e.id.startsWith("ip_"));
const before = new Set(current.filter((e) => !e.id.startsWith("ip_")).map((e) => e.id));
const after = new Set(upstream.map((e) => e.id));
const removed = [...before].filter((id) => !after.has(id));
const added = [...after].filter((id) => !before.has(id));
if (after.size !== upstream.length) throw new Error("The new list has the same id twice.");
console.log(`free-exercise-db: ${before.size} → ${after.size} (${added.length} new, ${removed.length} gone); ours: ${ours.length}`);
if (removed.length) {
  console.log(`Gone: ${removed.join(", ")}`);
  if (!args.includes("--allow-removed")) {
    console.error("Stopped: saved plans and workouts may use these ids. Re-run with --allow-removed if that's intended.");
    process.exit(1);
  }
}
const all = [...upstream, ...ours];
writeFileSync(FILE, "[\n" + all.map((e) => JSON.stringify(e)).join(",\n") + "\n]\n");
console.log(`Wrote ${all.length} movements to public/catalogue/exercises-v2.json. Run npm test and the tag and muscle reports.`);
