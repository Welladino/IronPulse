/* Loading the exercise catalogue: one file, public/catalogue/exercises-v2.json, with the free-exercise-db movements and
 * our own (ids starting "ip_"). If the site can't serve it, the upstream list plus our movements from the last cached
 * copy; offline, the last cached copy. Picture links and display names. */
import { ExerciseDBItem } from "../types";

export const EXERCISE_DB_URL =
  "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/dist/exercises.json";
const EXERCISE_IMAGE_BASE =
  "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/";

export const CATALOGUE_URL = "/catalogue/exercises-v2.json";
const CACHE_KEY = "ironpulse_exercise_db_v3";
const OLD_CACHE_KEY = "ironpulse_exercise_db_v2";

/** GitHub serves the same photos; the CDN refuses a few of them (e.g. the bench press ones). */
const EXERCISE_IMAGE_FALLBACK_BASE =
  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";

/** The GitHub copy of a CDN photo URL, or null when there is no other copy to try. */
export function getExerciseImageFallbackUrl(url: string): string | null {
  return url.startsWith(EXERCISE_IMAGE_BASE)
    ? EXERCISE_IMAGE_FALLBACK_BASE + url.slice(EXERCISE_IMAGE_BASE.length)
    : null;
}

export function getExerciseImageUrl(relativePath: string | undefined): string | null {
  if (!relativePath) return null;
  if (relativePath.startsWith("http://") || relativePath.startsWith("https://")) {
    return relativePath;
  }
  const cleaned = relativePath.replace(/^\/+/, "");
  return `${EXERCISE_IMAGE_BASE}${cleaned}`;
}

function validCatalogue(data: unknown): data is ExerciseDBItem[] {
  return Array.isArray(data) && data.length > 0 && data.every((e) => e && typeof e.id === "string" && typeof e.name === "string" && Array.isArray(e.primaryMuscles) && Array.isArray(e.secondaryMuscles) && Array.isArray(e.instructions) && Array.isArray(e.images));
}

async function fetchCatalogue(url: string, force: boolean): Promise<ExerciseDBItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: force ? "reload" : "default" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!validCatalogue(data)) throw new Error("Invalid exercise catalogue");
    return data;
  } finally { clearTimeout(timeout); }
}

function cachedCatalogue(): ExerciseDBItem[] {
  for (const key of [CACHE_KEY, OLD_CACHE_KEY]) {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (validCatalogue(data)) return data;
    } catch { /* storage unavailable */ }
  }
  return [];
}

export async function loadExerciseDatabase(forceRefresh = false): Promise<{ exercises: ExerciseDBItem[]; fromCache: boolean }> {
  const cached = cachedCatalogue();
  let fromCache = false;
  const exercises = await fetchCatalogue(CATALOGUE_URL, forceRefresh).catch(async () => {
    try {
      const gym = await fetchCatalogue(EXERCISE_DB_URL, forceRefresh);
      return [...gym.filter((e) => !e.id.startsWith("ip_")), ...cached.filter((e) => e.id.startsWith("ip_"))];
    } catch { fromCache = true; return cached; }
  });
  if (!exercises.length) throw new Error("Exercise catalogue unavailable. Try again when connected.");
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(exercises)); } catch { /* quota or privacy settings */ }
  return { exercises, fromCache };
}

export function formatMuscleName(m: string): string {
  return m
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
