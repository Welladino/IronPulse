/* Checks the AI's routine against what the athlete chose, and fixes what it got wrong: days that don't match one of
 * their weekly sessions (a track on a weekday; two tracks on one weekday are two sessions), more days than sessions, movements needing equipment they don't have, the same movement twice in a day,
 * gym equipment in a session set to "no gym", and rehab, mobility or stretching
 * work in a place they didn't put it (or more of it than the minutes they gave). The prompt asks for all of this;
 * models don't always listen, so the app makes sure. */
import type { EquipmentOption, ExerciseDBItem, LiftingBlock, RoutineDay, TrainingTrack } from "../types";
import { filterExercisesByUserEquipment, fitsAwayFromGym } from "../catalogue/equipment";
import { exerciseTags } from "../catalogue/tags";
import { isWarmupTrack, warmupBefore } from "./schedule";

/** Blocks that are rehab, mobility or stretching work. */
const PREP_BLOCKS: LiftingBlock[] = ["Rehab & Mobility", "Flexibility"];
const PREP_TRACKS = ["Injury Rehab & Mobility", "Stretching & Flexibility", "Session Warm-up"];
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface RoutineRules {
  /** The week's sessions in order: a weekday (0 = Monday) and the own-days track it's for (weeklySessions in
   *  planning/schedule.ts). Two tracks on one weekday are two sessions. */
  sessions: { weekday: number; track?: TrainingTrack; away?: boolean }[];
  /** Enabled every-session tracks. */
  addons: TrainingTrack[];
  equipment: EquipmentOption[];
  exerciseMap: Map<string, ExerciseDBItem>;
  allowedIds?: ReadonlySet<string>;
}

/** The track most of a day's main movements are marked with. */
function mainTrack(d: RoutineDay): string | undefined {
  const n = new Map<string, number>();
  for (const e of d.exercises) if ((e.section ?? "main") === "main" && e.track) n.set(e.track, (n.get(e.track) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** Most movements an every-session track gets for its minutes: about one every 3 minutes. */
export const addonCap = (minutes = 10) => Math.max(1, Math.ceil(minutes / 3));

/** One phase's days, fixed. `fixes` says what changed, in plain words. */
export function checkDays(days: RoutineDay[], rules: RoutineRules, fixes: string[], label = ""): RoutineDay[] {
  const at = label ? ` (${label})` : "";

  // 1. Sessions: each day becomes one of the week's sessions (a track on a weekday), no two days for the same session,
  // no more days than sessions. Match on weekday and track first, then weekday, then track, then anything free.
  const slots = rules.sessions.length ? rules.sessions : [0, 2, 4].map((weekday) => ({ weekday, track: undefined }));
  const taken = new Set<number>();
  const slotOf = new Map<RoutineDay, number>();
  const trackOf = (d: RoutineDay) => d.track ?? mainTrack(d);
  const pass = (fits: (d: RoutineDay, s: (typeof slots)[number]) => boolean) => {
    for (const d of days) {
      if (slotOf.has(d)) continue;
      const k = slots.findIndex((s, i) => !taken.has(i) && fits(d, s));
      if (k >= 0) { taken.add(k); slotOf.set(d, k); }
    }
  };
  pass((d, s) => d.weekday === s.weekday && !!s.track && trackOf(d) === s.track.name);
  const late = days.filter((d) => !slotOf.has(d));
  pass((d, s) => !!s.track && trackOf(d) === s.track.name);
  // Unlabelled legacy responses may use the remaining slots. Never relabel an explicit track as another.
  const compatible = (d: RoutineDay, s: (typeof slots)[number]) => !s.track || !trackOf(d) || trackOf(d) === s.track.name;
  pass((d, s) => d.weekday === s.weekday && compatible(d, s));
  pass(compatible);
  const placed: RoutineDay[] = [];
  for (const d of days) {
    const k = slotOf.get(d);
    if (k === undefined) { fixes.push(`Removed "${d.dayName}"${at}: you have ${slots.length} sessions a week.`); continue; }
    const s = slots[k];
    if (late.includes(d) && d.weekday !== undefined && d.weekday !== s.weekday) fixes.push(`Moved "${d.dayName}"${at} from ${WD[d.weekday] ?? "?"} to ${WD[s.weekday]}, one of your ${s.track ? `${s.track.name} ` : "training "}days.`);
    placed.push({ ...d, weekday: s.weekday, track: s.track?.name ?? d.track });
  }
  placed.sort((a, b) => slotOf.get(days.find((x) => x.id === a.id)!)! - slotOf.get(days.find((x) => x.id === b.id)!)!);

  // 2. Equipment and 3. placement of rehab, mobility and stretching work.
  // Every-session rehab, mobility or stretching tracks, by where the athlete put them. Several can share a section.
  const prep = rules.addons.filter((t) => PREP_TRACKS.includes(t.type));
  const byTrackSection = {
    warmup: prep.filter((t) => (t.addonWhen ?? "warmup") === "warmup"),
    finisher: prep.filter((t) => t.addonWhen === "finisher"),
  };
  const minutes = (ts: TrainingTrack[]) => ts.reduce((a, t) => a + (t.addonMinutes ?? 10), 0);
  const anyPrepAddon = prep.length > 0;
  const warm = rules.addons.find(isWarmupTrack);
  return placed.map((d) => {
    const session = rules.sessions.find((x) => x.weekday === d.weekday && x.track?.name === d.track);
    const owner = session?.track;
    const prepDay = !!owner && PREP_TRACKS.includes(owner.type);
    // The session warm-up goes only before the kinds of session the athlete picked.
    const noWarmup = !!warm && !warmupBefore(warm, owner?.type);
    // A track with its own days that is also an add-on isn't added to other sessions on its own weekdays.
    const here = (ts: TrainingTrack[]) => ts.filter((t) => !(t.scheduleMode === "dedicated_days" && rules.sessions.some((s) => s.weekday === d.weekday && s.track?.id === t.id)));
    const bySection = { warmup: here(byTrackSection.warmup), finisher: here(byTrackSection.finisher) };
    const counts = { warmup: 0, finisher: 0 };
    const seen = new Set<string>();
    const exercises = d.exercises.flatMap((e) => {
      // The same movement twice in one day (say in the warm-up and the main part): keep the first.
      if (seen.has(e.exerciseId)) {
        fixes.push(`Removed a second ${e.exerciseName} from "${d.dayName}"${at}.`);
        return [];
      }
      seen.add(e.exerciseId);
      const item = rules.exerciseMap.get(e.exerciseId);
      if (rules.allowedIds && (!item || !rules.allowedIds.has(e.exerciseId))) {
        fixes.push(`Removed ${e.exerciseName} from "${d.dayName}"${at}: not in the allowed exercise list.`);
        return [];
      }
      if (item && !session?.away && !filterExercisesByUserEquipment([item], rules.equipment).length) {
        fixes.push(`Removed ${e.exerciseName} from "${d.dayName}"${at}: it needs ${item.equipment}, which isn't in your equipment.`);
        return [];
      }
      if (item && session?.away && !fitsAwayFromGym(item)) {
        fixes.push(`Removed ${e.exerciseName} from "${d.dayName}"${at}: it needs ${item.equipment}, and that session is away from the gym.`);
        return [];
      }
      if (owner && (e.section ?? "main") === "main" && !PREP_BLOCKS.includes(e.block) && e.track && e.track !== owner.name && !e.byHand) {
        fixes.push(`Removed ${e.exerciseName} from "${d.dayName}"${at}: it belongs to another track.`);
        return [];
      }
      if (noWarmup && warm && e.track === warm.name && !e.byHand) {
        fixes.push(`Removed ${e.exerciseName} from "${d.dayName}"${at}: you don't want the session warm-up before ${owner?.name ?? "this"} sessions.`);
        return [];
      }
      if (prepDay || !PREP_BLOCKS.includes(e.block) || e.byHand) return [e];
      // Rehab, mobility or stretching work on a lifting day: only where the athlete put it.
      let section = e.section ?? "main";
      const home = bySection.warmup.length ? "warmup" : bySection.finisher.length ? "finisher" : null;
      if (section === "main" && home) section = home;
      const tracks = section === "warmup" || section === "finisher" ? bySection[section] : [];
      const generalWarmup = !anyPrepAddon && section === "warmup";
      if (!tracks.length && !generalWarmup) {
        fixes.push(`Removed ${e.exerciseName} from the ${section === "main" ? "main part" : section} of "${d.dayName}"${at}: your setup doesn't put that kind of work there.`);
        return [];
      }
      const key = section as "warmup" | "finisher";
      const cap = tracks.length ? addonCap(minutes(tracks)) : 2;
      if (counts[key] >= cap) {
        fixes.push(`Removed ${e.exerciseName} from "${d.dayName}"${at}: the ${key === "warmup" ? "warm-up" : "finisher"} was longer than ${tracks.length ? `${minutes(tracks)} minutes` : "2 movements"}.`);
        return [];
      }
      counts[key]++;
      const track = tracks.find((t) => t.name === e.track) ?? tracks[0];
      return [{ ...e, section: key, track: track?.name ?? e.track }];
    });
    return { ...d, exercises };
  });
}

/** Every phase's days, fixed. */
export function checkRoutine(phaseDays: RoutineDay[][], rules: RoutineRules, phaseNames: string[] = []): { phaseDays: RoutineDay[][]; fixes: string[] } {
  const fixes: string[] = [];
  const out = phaseDays.map((days, i) => checkDays(days, rules, fixes, phaseNames[i] ?? ""));
  return { phaseDays: out, fixes };
}

/** Fewest main movements a strength session needs; one movement means the AI stopped part way. */
const MIN_STRENGTH_MAIN = 2;

/**
 * Reject rather than save a partial plan or silently borrow a different phase's split. Covers a model that stops part
 * way (missing phases or sessions, empty or one-movement days) and a session that checkDays emptied: pass the AI's
 * days from before checking as `before`, and a session that lost more than half its main movements is a problem.
 */
export function routineProblems(phaseDays: RoutineDay[][], rules: RoutineRules, phaseNames: string[], before?: RoutineDay[][]): string[] {
  const problems: string[] = [];
  const sessions = rules.sessions.length ? rules.sessions : [0, 2, 4].map((weekday) => ({ weekday, track: undefined }));
  if (phaseDays.length !== phaseNames.length) problems.push(`expected ${phaseNames.length} phases, received ${phaseDays.length}`);
  phaseNames.forEach((name, i) => {
    const days = phaseDays[i] ?? [];
    for (const slot of sessions) {
      const day = days.find((d) => d.weekday === slot.weekday && (!slot.track || d.track === slot.track.name));
      const label = `${name}, ${WD[slot.weekday]}${slot.track ? " " + slot.track.name : ""}`;
      if (!day) { problems.push(`missing ${label}`); continue; }
      const main = day.exercises.filter((e) => (e.section ?? "main") === "main");
      // A dedicated recovery or stretching session may consist entirely of preparatory or stretching work.
      if (!(slot.track && PREP_TRACKS.includes(slot.track.type) ? day.exercises.length : main.length)) {
        problems.push(`no usable exercises in ${label}`);
      } else if (slot.track?.type === "Strength & Conditioning" && main.length < MIN_STRENGTH_MAIN) {
        problems.push(`only ${main.length} exercise in ${label}`);
      }
      const raw = before?.[i]?.find((d) => d.id === day.id);
      const rawMain = raw ? raw.exercises.filter((e) => (e.section ?? "main") === "main").length : 0;
      if (rawMain >= 2 && main.length > 0 && main.length * 2 < rawMain) {
        problems.push(`most exercises removed from ${label} (${main.length} of ${rawMain} left)`);
      }
      const families = main.map((e) => {
        const item = rules.exerciseMap.get(e.exerciseId);
        return item && exerciseTags(item).family;
      });
      const strength = families.some((f) => f && ["squat", "lunge", "hinge", "h-push", "v-push", "h-pull", "v-pull", "olympic", "isolation", "core", "carry"].includes(f));
      const cardio = families.some((f) => f && ["cardio", "plyo", "carry"].includes(f));
      if (slot.track?.type === "Stretching & Flexibility" && (main.some((e) => ![...PREP_BLOCKS, "Core"].includes(e.block)) || families.some((f) => f && !["stretch", "mobility", "smr", "core"].includes(f)))) {
        problems.push(`incorrect exercise type in ${label}`);
      }
      if (slot.track?.type === "Stamina & Cardio" && !(rules.allowedIds ? cardio : main.some((e) => e.block === "Stamina & Cardio")) && !slot.track.styles?.includes("Circuits")) {
        problems.push(`no cardio work in ${label}`);
      }
      if (slot.track?.type === "Strength & Conditioning" && !(rules.allowedIds ? strength : main.some((e) => ["Compound", "Targeted Isolation", "Core"].includes(e.block)))) {
        problems.push(`no strength work in ${label}`);
      }
    }
  });
  return problems;
}
