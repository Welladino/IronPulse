/* The weekly rotation: every slot in a phase's days gets a different movement each week, so no two weeks look the
 * same. Rules (docs/planning/research/2026-12-18_exercise-selection-and-rotation_research.md, decisions 1–5):
 *  - Main lifts change every week (every 2 weeks for beginners) to another of the same family; one comes back after
 *    at least 2 weeks. In a "Strength block" progression they change only in the first phase.
 *  - Accessories change every week; one comes back after at least 3 weeks off (week 1, then week 5 at the earliest).
 *  - The gap counts across all 12 weeks and every day, and nothing is used twice in a week.
 *  - Warm-up and cool-down work (mobility, stretches, foam rolling) and carries have few options and repeat
 *    naturally: they change week to week when they can, may come back after one week off, and a repeat isn't flagged.
 *  - When the user's equipment runs out, bodyweight movements of the same family and muscle come in; only then a
 *    movement repeats early, and that slot-week is listed in `repeats`. A slot with nothing the user may do (a new
 *    severe injury) is listed in `blocked` and omitted from the displayed week, for a rebuild.
 * It is saved with the plan (QuarterPlanConfig.rotation) and rebuilt when what it was built from changes, keeping
 * weeks already behind the user. */
import type { ExerciseDBItem, ExerciseSlot, PlannedExercise, QuarterPlanConfig, Rotation, RoutineDay, UserProfile } from "../types";
import { exerciseTags } from "../catalogue/tags";
import { allowedForUser } from "./pick";
import { fitsAwayFromGym } from "../catalogue/equipment";
import { muscleUse, STABILITY_MUSCLES } from "../catalogue/muscles";
import { focusOf, priorityMuscles } from "./coverage";
import { weeklySessions } from "./schedule";

const MAIN_GAP = 2;
const ACCESSORY_GAP = 4;
const LOOSE_GAP = 2;
/** Families on the looser rules: few options, and the same drill in a warm-up is normal. */
const LOOSE = new Set(["mobility", "stretch", "smr", "carry"]);

/** FNV-1a, for a fixed tie-break order and a short signature. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Whether a planned movement takes part in the rotation. */
export const rotates = (e: PlannedExercise) => !!e.slot && !e.byHand && !e.testId;

/** The slot for a movement the AI picked: its family and muscle, and whether it leads the session. */
export function slotFor(ex: ExerciseDBItem, main: boolean): ExerciseSlot {
  const t = exerciseTags(ex);
  return { family: t.family, muscle: t.muscle, ...(main ? { main: true } : {}) };
}

/** Slots for a day the AI built: the first two main-section lifts that can lead a session are its main lifts. */
export function withSlots(days: RoutineDay[], byId: Map<string, ExerciseDBItem>): RoutineDay[] {
  return days.map((d) => {
    let mains = 0;
    return {
      ...d,
      exercises: d.exercises.map((e) => {
        const ex = byId.get(e.exerciseId);
        if (!ex || e.byHand || e.testId) return e;
        const main = (e.section ?? "main") === "main" && exerciseTags(ex).role === "main" && mains < 2;
        if (main) mains++;
        return { ...e, slot: slotFor(ex, main) };
      }),
    };
  });
}

const phaseForWeek = (qp: QuarterPlanConfig, week: number) => qp.phases.find((p) => week >= p.startWeek && week <= p.endWeek);

/** What the rotation depends on: change any of it and the rotation is built again. */
export function rotationSignature(p: UserProfile): string {
  const qp = p.quarterPlan;
  const slots = qp.phases.map((ph) => [ph.id, ph.startWeek, ph.endWeek, (qp.phaseRoutines?.[ph.id] ?? []).map((d) => [d.id, d.weekday, d.track, d.exercises.filter(rotates).map((e) => `${e.uid}:${e.exerciseId}:${e.slot!.family}:${e.slot!.muscle}:${e.slot!.main ? 1 : 0}`)])]);
  const injuries = p.injuries.filter((i) => i.active).map((i) => `${i.area}:${i.severity}`);
  return hash(JSON.stringify(["training-intelligence-v4", p.muscleFocus, qp.tracks, qp.dayWeekdays, qp.startDate ?? "", qp.progression?.mode ?? "", p.experienceLevel ?? "", p.equipment, injuries, slots])).toString(36);
}

/** True when the plan has slots and its saved rotation was built from something else. */
export function rotationOutOfDate(p: UserProfile): boolean {
  const hasSlots = Object.values(p.quarterPlan.phaseRoutines ?? {}).some((days) => days.some((d) => d.exercises.some(rotates)));
  if (!hasSlots) return !!p.quarterPlan.rotation;
  return p.quarterPlan.rotation?.sig !== rotationSignature(p);
}

/** Build the rotation for all 12 weeks. `library` is the whole movement list. Returns undefined when nothing rotates. */
export function buildRotation(p: UserProfile, library: ExerciseDBItem[]): Rotation | undefined {
  const qp = p.quarterPlan;
  const prev = qp.rotation;
  const byId = new Map(library.map((e) => [e.id, e]));
  const who = { equipment: p.equipment, experienceLevel: p.experienceLevel, injuries: p.injuries };
  const pool = allowedForUser(library, who);
  const bodyweight = allowedForUser(library, who, true);
  const outside = allowedForUser(library.filter(fitsAwayFromGym), { ...who, equipment: ["Full Gym"] });
  const sessions = weeklySessions(qp.tracks ?? []);
  const protectedMuscles = new Set([...priorityMuscles(focusOf(p)), ...STABILITY_MUSCLES]);
  const seed = `${p.id}:${qp.startDate ?? ""}`;
  const beginner = p.experienceLevel === "Beginner";
  const block = qp.progression?.mode === "block";

  const ids: string[] = [];
  const names: string[] = [];
  const index = new Map<string, number>();
  const ref = (ex: { id: string; name: string }) => {
    let i = index.get(ex.id);
    if (i === undefined) {
      i = ids.length;
      ids.push(ex.id);
      names.push(ex.name);
      index.set(ex.id, i);
    }
    return i;
  };
  const weeks: Rotation["weeks"] = {};
  const repeats: string[] = [];
  const blocked: string[] = [];
  const lastUsed = new Map<string, number>();
  const use = (id: string, week: number) => lastUsed.set(id, Math.max(lastUsed.get(id) ?? -99, week));

  // A new round: the last weeks of the old one count as just done, so week 1 doesn't repeat them.
  const sameRound = !!prev && prev.start === qp.startDate;
  if (prev && !sameRound) {
    for (const w of [10, 11, 12]) for (const i of Object.values(prev.weeks[String(w)] ?? {})) if (prev.ids[i]) use(prev.ids[i], w - 12);
  }

  let any = false;
  for (let week = 1; week <= 12; week++) {
    const phase = phaseForWeek(qp, week);
    const days = phase ? qp.phaseRoutines?.[phase.id] ?? [] : [];
    const slots = days.flatMap((d) => d.exercises.filter(rotates));
    const awaySlots = new Set(days.filter((d) => sessions.some((s) => s.away && s.weekday === (qp.dayWeekdays?.[d.id] ?? d.weekday) && s.track.name === (d.track ?? d.exercises.find((e) => (e.section ?? "main") === "main" && e.track)?.track))).flatMap((d) => d.exercises.map((e) => e.uid)));
    if (!slots.length) continue;
    any = true;
    const picks: Record<string, number> = {};
    weeks[String(week)] = picks;

    // Weeks already behind the user keep what they were, when the old rotation is for this round.
    const kept = sameRound && week < qp.currentWeek ? prev!.weeks[String(week)] : undefined;
    if (kept) {
      for (const e of slots) {
        const i = kept[e.uid];
        if (i === undefined || !prev!.ids[i]) continue;
        if (prev!.blocked?.includes(`${week}:${e.uid}`)) blocked.push(`${week}:${e.uid}`);
        picks[e.uid] = ref({ id: prev!.ids[i], name: prev!.names[i] });
        use(prev!.ids[i], week);
      }
      if (Object.keys(picks).length === slots.length) continue;
    }

    const usedThisWeek = new Set(Object.values(picks).map((i) => ids[i]));
    const firstOfPhase = week === phase!.startWeek;
    const phaseIndex = qp.phases.indexOf(phase!);
    const lastWeek = weeks[String(week - 1)];
    // Main lifts pick first, so they get the best options.
    const order = [...slots.filter((e) => e.slot!.main), ...slots.filter((e) => !e.slot!.main)];

    for (const e of order) {
      if (picks[e.uid] !== undefined) continue;
      const slot = e.slot!;
      const template = byId.get(e.exerciseId);
      const measure = template ? exerciseTags(template).measure : undefined;
      const away = awaySlots.has(e.uid);
      const eligible = away ? outside : pool;
      const fallback = away ? outside : bodyweight;
      const originalUse = template ? muscleUse(template) : undefined;
      const steadying = originalUse?.stabilisers.filter((m) => protectedMuscles.has(m)) ?? [];
      const relevant = originalUse?.direct.filter((m) => slot.family === "isolation" || protectedMuscles.has(m)) ?? [];

      const loose = LOOSE.has(slot.family);
      const gap = slot.main ? MAIN_GAP : loose ? LOOSE_GAP : ACCESSORY_GAP;
      const fits = (ex: ExerciseDBItem) => {
        const t = exerciseTags(ex);
        if (t.family !== slot.family || (measure && t.measure !== measure)) return false;
        if (away && !fitsAwayFromGym(ex)) return false;
        const use = muscleUse(ex);
        if (relevant.some((m) => !use.direct.includes(m))) return false;
        if (steadying.some((m) => !use.stabilisers.includes(m) && !use.direct.includes(m) && !use.indirect.includes(m))) return false;
        // Isolation work, stretches and foam rolling are about one muscle; keep it.
        return !["isolation", "stretch", "smr"].includes(slot.family) || t.muscle === slot.muscle;
      };
      const holdMain = slot.main && !firstOfPhase && (block ? phaseIndex > 0 : beginner && (week - phase!.startWeek) % 2 === 1);
      const held = holdMain && lastWeek?.[e.uid] !== undefined ? ids[lastWeek[e.uid]] : undefined;
      if (held && !usedThisWeek.has(held) && [...eligible, ...fallback].some((ex) => ex.id === held && fits(ex))) {
        picks[e.uid] = lastWeek[e.uid];
        usedThisWeek.add(held);
        use(held, week);
        continue;
      }

      const free = (ex: ExerciseDBItem) => !usedThisWeek.has(ex.id) && week - (lastUsed.get(ex.id) ?? -99) >= gap;
      const score = (ex: ExerciseDBItem) => {
        const t = exerciseTags(ex);
        const since = week - (lastUsed.get(ex.id) ?? -99);
        return (t.tier === "staple" ? 100 : 0) + (slot.main && t.role === "main" ? 40 : 0) + (t.muscle === slot.muscle ? 20 : 0)
          + (template && ex.equipment === template.equipment ? 5 : 0) + Math.min(30, since) + (hash(seed + ex.id + week) % 1000) / 1000;
      };
      const best = (list: ExerciseDBItem[]) => list.reduce<ExerciseDBItem | undefined>((a, ex) => (!a || score(ex) > score(a) ? ex : a), undefined);

      // The first week of a phase keeps the AI's own pick when the rules allow it.
      let pick = firstOfPhase && template && free(template) && eligible.includes(template) && fits(template) ? template : undefined;
      pick ??= best(eligible.filter((ex) => fits(ex) && free(ex)));
      pick ??= best(fallback.filter((ex) => fits(ex) && free(ex)));
      if (!pick) {
        // Nothing left that the rules allow: the longest-rested option, or the AI's own pick, and say so.
        // Warm-up work may also repeat within a week (the same drill before two sessions).
        const options = [...eligible, ...fallback].filter((ex) => fits(ex) && (loose || !usedThisWeek.has(ex.id)));
        pick = options.sort((a, b) => (lastUsed.get(a.id) ?? -99) - (lastUsed.get(b.id) ?? -99))[0];
        if (!pick) {
          pick = template;
          if (template && (eligible.includes(template) || fallback.includes(template)) && fits(template)) {
            if (!loose) repeats.push(`${week}:${e.uid}`);
          } else blocked.push(`${week}:${e.uid}`);
        } else if (!loose) repeats.push(`${week}:${e.uid}`);
      }
      if (!pick) continue;
      picks[e.uid] = ref(pick);
      usedThisWeek.add(pick.id);
      use(pick.id, week);
    }
  }
  if (!any) return undefined;
  return { sig: rotationSignature(p), start: qp.startDate, ids, names, weeks, ...(repeats.length ? { repeats } : {}), ...(blocked.length ? { blocked } : {}) };
}

/** A phase's days as they are in a given week of the rotation. Movements outside the rotation stay as they are. */
export function applyRotation(rotation: Rotation | undefined, days: RoutineDay[], week: number): RoutineDay[] {
  const picks = rotation?.weeks[String(week)];
  if (!picks) return days;
  return days.map((d) => ({
    ...d,
    exercises: d.exercises.filter((e) => !rotation!.blocked?.includes(`${week}:${e.uid}`)).map((e) => {
      const i = rotates(e) ? picks[e.uid] : undefined;
      if (i === undefined || !rotation!.ids[i] || rotation!.ids[i] === e.exerciseId) return e;
      return { ...e, exerciseId: rotation!.ids[i], exerciseName: rotation!.names[i] };
    }),
  }));
}

/** The profile with its rotation brought up to date, or the same profile when nothing changed. */
export function withRotation(p: UserProfile, library: ExerciseDBItem[]): UserProfile {
  if (!library.length || !rotationOutOfDate(p)) return p;
  const rotation = buildRotation(p, library);
  return { ...p, quarterPlan: { ...p.quarterPlan, rotation } };
}
