/* The training file: one CSV with the profile, plan, routine and workouts, readable in a spreadsheet and by an AI,
 * and importable again. Sections start with a [Name] line, then a header row, then rows.
 * Import changes only the routine and adds workouts; Profile, Injuries, Tracks and Phases are for reading.
 * The "IronPulse training coach" skill (src/content/skills/trainingCoach.ts) describes this format; change them together.
 * Runbook: docs/runbook/05-data-and-security/storage-and-sync.md */
import type {
  ExerciseDBItem, LiftingBlock, LoggedWorkout, PlannedExercise, QuarterPlanConfig, RoutineDay, UserProfile,
} from "../types";
import { csvSafe, csvUnsafe, exportProfileToCSV, parseCSVToWorkouts, uid } from "./storage";
import { classifyExerciseBlock, getDefaultRestForBlock } from "./exerciseDb";
import { weekdaysFor } from "./plan";

export const TRAINING_FILE_MARK = "IronPulse training file";
export const EXERCISE_LIBRARY_URL = "https://github.com/yuhonas/free-exercise-db";
export const EXERCISE_LIBRARY_JSON = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";

export const ROUTINE_HEADER = ["Applies to", "Day", "Weekday", "Focus", "Exercise", "Exercise ID", "Block", "Section", "Sets", "Reps", "Rest (s)", "Next rest (s)", "Track", "Notes"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BLOCKS: LiftingBlock[] = ["Rehab & Mobility", "Compound", "Targeted Isolation", "Core", "Stamina & Cardio", "Flexibility", "Yoga"];

/* ---------- Writing ---------- */

const cell = (v: unknown) => {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  return /[",]/.test(s) || /^[=+\-@\t\r]/.test(s) ? `"${csvSafe(s).replace(/"/g, '""')}"` : s;
};
const line = (cells: unknown[]) => cells.map(cell).join(",");

/** Each routine the plan holds, with its label: the default days, each phase's days, and weeks with their own. */
export function routineScopes(p: UserProfile): { label: string; days: RoutineDay[] }[] {
  const qp = p.quarterPlan;
  const out: { label: string; days: RoutineDay[] }[] = [];
  if (p.routineDays.length) out.push({ label: "Default", days: p.routineDays });
  for (const ph of qp.phases) {
    const d = qp.phaseRoutines?.[ph.id];
    if (d?.length) out.push({ label: `Phase: ${ph.name}`, days: d });
  }
  for (const [w, d] of Object.entries(qp.weekRoutines ?? {}).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    if (d.length) out.push({ label: `Week ${w}`, days: d });
  }
  return out;
}

export function exportTrainingFile(p: UserProfile, today = new Date()): string {
  const qp = p.quarterPlan;
  const rows: string[] = [
    line([TRAINING_FILE_MARK, 1]),
    line(["Exported", today.toISOString().slice(0, 10)]),
    line(["Read me", "Change rows in [Routine] or add rows to [Workouts], keep the headers, then import it in IronPulse (Settings). The other sections are for reading."]),
    line(["Exercise library", EXERCISE_LIBRARY_URL]),
    "",
    "[Profile]",
    line(["Field", "Value"]),
    line(["Name", p.name]),
    line(["Age", p.age]),
    line(["Experience", p.experienceLevel ?? ""]),
    line(["Unit", p.unit]),
    line(["Goals", p.goals.join("; ")]),
    line(["Equipment", p.equipment.join("; ")]),
    line(["Plan", qp.title]),
    line(["Current week", qp.currentWeek]),
    line(["Start date", qp.startDate ?? ""]),
    "",
    "[Injuries]",
    line(["Area", "Severity", "Active", "Notes", "Details"]),
    ...p.injuries.map((i) => line([i.area, i.severity, i.active ? "Yes" : "No", i.notes, i.details ?? ""])),
    "",
    "[Tracks]",
    line(["Track", "Type", "On", "Schedule", "Days per week", "Goals", "Methods", "Notes"]),
    ...(qp.tracks ?? []).map((t) => line([t.name, t.type, t.enabled ? "Yes" : "No", t.scheduleMode === "dedicated_days" ? "Own days" : `Every session (${t.addonWhen ?? "warmup"})`, t.daysPerWeek, t.goals.join("; "), t.trainingMethods.join("; "), t.notes ?? ""])),
    "",
    "[Phases]",
    line(["Phase", "From week", "To week", "Split", "Focus", "Intensity", "Sets change", "Rest multiplier"]),
    ...qp.phases.map((ph) => line([ph.name, ph.startWeek, ph.endWeek, ph.splitName ?? "", ph.focus, ph.intensityGuidance, ph.setsDelta, ph.restMultiplier])),
    "",
    "[Routine]",
    line(ROUTINE_HEADER),
  ];
  for (const s of routineScopes(p)) {
    const wd = weekdaysFor(qp, s.days);
    for (const d of s.days) {
      for (const e of d.exercises) {
        rows.push(line([s.label, d.dayName, WEEKDAYS[wd[d.id]] ?? "", d.focus, e.exerciseName, e.exerciseId, e.block, e.section ?? "main", e.targetSets, e.targetReps, e.restSeconds, e.transitionRestSeconds, e.track ?? "", e.notes ?? ""]));
      }
    }
  }
  rows.push("", "[Workouts]", exportProfileToCSV(p));
  return rows.join("\n") + "\n";
}

/* ---------- Reading ---------- */

/** Split one CSV line into cells (quotes and "" escapes). */
function cells(lineText: string): string[] {
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < lineText.length; i++) {
    const ch = lineText[i];
    if (ch === '"') {
      if (q && lineText[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => csvUnsafe(c.trim()));
}

export const isTrainingFile = (text: string) => text.replace(/^﻿/, "").trimStart().replace(/^"/, "").startsWith(TRAINING_FILE_MARK);

/** The file's sections, by lower-case name, as raw lines (header first). */
function sections(text: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  let cur: string[] | null = null;
  for (const raw of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const c = cells(raw);
    const m = /^\[(.+)\]$/.exec(c[0] ?? "");
    if (m && c.slice(1).every((x) => !x)) { cur = []; map.set(m[1].trim().toLowerCase(), cur); continue; }
    if (cur && raw.replace(/,/g, "").trim()) cur.push(raw);
  }
  return map;
}

export type RoutineTarget = { kind: "default" } | { kind: "phase"; id: string } | { kind: "week"; week: number };

export interface TrainingImport {
  /** Routines found in the file, each replacing the matching one in the plan. */
  routines: { label: string; target: RoutineTarget; days: RoutineDay[] }[];
  workouts: LoggedWorkout[];
  /** Exercise names not found in the exercise library. */
  unmatched: string[];
  /** Rows that couldn't be used, in plain words. */
  problems: string[];
}

const num = (v: string | undefined, fallback: number) => { const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) ? n : fallback; };
const sectionOf = (v: string): PlannedExercise["section"] => { const s = v.toLowerCase(); return s.startsWith("warm") ? "warmup" : s.startsWith("fin") ? "finisher" : "main"; };

function currentDays(p: UserProfile, t: RoutineTarget): RoutineDay[] {
  if (t.kind === "default") return p.routineDays;
  if (t.kind === "phase") return p.quarterPlan.phaseRoutines?.[t.id] ?? [];
  return p.quarterPlan.weekRoutines?.[String(t.week)] ?? [];
}

/** Read a training file, or an older workouts-only CSV. Nothing changes until applyTrainingImport. */
export function parseTrainingFile(text: string, p: UserProfile, library: Map<string, ExerciseDBItem>): TrainingImport {
  const problems: string[] = [];
  const unmatched = new Set<string>();
  const byName = new Map<string, ExerciseDBItem>();
  for (const ex of library.values()) byName.set(ex.name.toLowerCase(), ex);
  const known = (id: string, name: string) => library.get(id) ?? byName.get(name.toLowerCase());

  if (!isTrainingFile(text)) {
    const workouts = parseCSVToWorkouts(text, library);
    if (library.size) for (const w of workouts) for (const e of w.exercises) if (!library.has(e.exerciseId)) unmatched.add(e.exerciseName);
    return { routines: [], workouts, unmatched: [...unmatched], problems };
  }

  const sec = sections(text);
  const workoutLines = sec.get("workouts") ?? [];
  const workouts = workoutLines.length > 1 ? parseCSVToWorkouts(workoutLines.join("\n"), library) : [];
  if (library.size) for (const w of workouts) for (const e of w.exercises) if (!library.has(e.exerciseId)) unmatched.add(e.exerciseName);

  const routines: TrainingImport["routines"] = [];
  const rLines = sec.get("routine") ?? [];
  if (rLines.length > 1) {
    const head = cells(rLines[0]).map((h) => h.toLowerCase());
    const col = (name: string) => head.indexOf(name.toLowerCase());
    const ix = Object.fromEntries(ROUTINE_HEADER.map((h) => [h, col(h)]));
    if (ix["Applies to"] < 0 || ix["Day"] < 0 || ix["Exercise"] < 0) {
      problems.push("The Routine section is missing its Applies to, Day or Exercise column, so the routine wasn't read.");
    } else {
      const groups = new Map<string, { target: RoutineTarget; rows: string[][] }>();
      rLines.slice(1).forEach((raw, n) => {
        const c = cells(raw);
        const get = (h: string) => (ix[h] >= 0 ? c[ix[h]] ?? "" : "");
        const label = get("Applies to"), exName = get("Exercise"), day = get("Day");
        if (!exName || !day) { problems.push(`Routine row ${n + 1} has no day or exercise, so it was skipped.`); return; }
        let target: RoutineTarget | null = null;
        const ph = /^phase\s*:\s*(.+)$/i.exec(label), wk = /^week\s*(\d+)$/i.exec(label);
        if (/^default$/i.test(label)) target = { kind: "default" };
        else if (ph) { const found = p.quarterPlan.phases.find((x) => x.name.toLowerCase() === ph[1].trim().toLowerCase()); if (found) target = { kind: "phase", id: found.id }; }
        else if (wk && Number(wk[1]) >= 1 && Number(wk[1]) <= 12) target = { kind: "week", week: Number(wk[1]) };
        if (!target) { const msg = `"${label}" isn't a phase in your plan, so its routine rows were skipped. Phases are changed in the app.`; if (!problems.includes(msg)) problems.push(msg); return; }
        const key = target.kind === "default" ? "default" : target.kind === "phase" ? `phase:${target.id}` : `week:${target.week}`;
        if (!groups.has(key)) groups.set(key, { target, rows: [] });
        groups.get(key)!.rows.push(c);
      });

      for (const [, g] of groups) {
        const old = currentDays(p, g.target);
        const days: RoutineDay[] = [];
        for (const c of g.rows) {
          const get = (h: string) => (ix[h] >= 0 ? c[ix[h]] ?? "" : "");
          const dayName = get("Day");
          let d = days.find((x) => x.dayName.toLowerCase() === dayName.toLowerCase());
          if (!d) {
            const prev = old.find((x) => x.dayName.toLowerCase() === dayName.toLowerCase());
            const wdi = WEEKDAYS.findIndex((w) => w.toLowerCase() === get("Weekday").slice(0, 3).toLowerCase());
            d = { id: prev?.id ?? uid("day"), dayName, focus: get("Focus") || prev?.focus || "", exercises: [], ...(wdi >= 0 ? { weekday: wdi } : prev?.weekday !== undefined ? { weekday: prev.weekday } : {}) };
            days.push(d);
          }
          const name = get("Exercise"), id = get("Exercise ID");
          const lib = known(id, name);
          if (!lib && library.size) unmatched.add(name);
          const prevDay = old.find((x) => x.id === d!.id);
          const prevEx = prevDay?.exercises.find((e) => (lib ? e.exerciseId === lib.id : e.exerciseName.toLowerCase() === name.toLowerCase()));
          const blockIn = BLOCKS.find((b) => b.toLowerCase() === get("Block").toLowerCase());
          const block = blockIn ?? prevEx?.block ?? classifyExerciseBlock(lib);
          const rest = getDefaultRestForBlock(block, p.goals);
          const track = get("Track"), notes = get("Notes");
          d.exercises.push({
            uid: prevEx?.uid ?? uid("px"),
            exerciseId: lib?.id ?? prevEx?.exerciseId ?? (id || name.replace(/\s+/g, "_")),
            exerciseName: lib?.name ?? name,
            block,
            targetSets: Math.max(1, Math.round(num(get("Sets"), 3))),
            targetReps: get("Reps") || "8-12",
            restSeconds: Math.max(0, Math.round(num(get("Rest (s)"), rest.restSeconds))),
            transitionRestSeconds: Math.max(0, Math.round(num(get("Next rest (s)"), rest.transitionRestSeconds))),
            section: sectionOf(get("Section")),
            ...(track ? { track } : {}),
            ...(notes ? { notes } : {}),
            ...(prevEx?.byHand ? { byHand: true } : {}),
          });
        }
        const label = g.target.kind === "default" ? "Default" : g.target.kind === "phase" ? `Phase: ${p.quarterPlan.phases.find((x) => x.id === (g.target as { id: string }).id)?.name}` : `Week ${g.target.week}`;
        routines.push({ label, target: g.target, days });
      }
    }
  }
  return { routines, workouts, unmatched: [...unmatched], problems };
}

/* ---------- Preview and apply ---------- */

const workoutKey = (w: LoggedWorkout) => `${w.date.slice(0, 10)}|${w.dayName.trim().toLowerCase()}`;
const exSig = (e: PlannedExercise) => [e.exerciseId, e.block, e.targetSets, e.targetReps, e.restSeconds, e.transitionRestSeconds, e.section ?? "main", e.track ?? "", e.notes ?? ""].join("|");

export interface RoutineChange { label: string; lines: string[] }
export interface ImportPreview {
  routines: RoutineChange[];
  newWorkouts: number;
  skippedWorkouts: number;
  /** Anything to apply at all. */
  hasChanges: boolean;
}

/** What importing would change, in plain words. */
export function previewImport(p: UserProfile, imp: TrainingImport): ImportPreview {
  const routines: RoutineChange[] = [];
  for (const r of imp.routines) {
    const old = currentDays(p, r.target);
    const wd = weekdaysFor(p.quarterPlan, old);
    const lines: string[] = [];
    for (const d of r.days) {
      const o = old.find((x) => x.id === d.id);
      if (!o) { lines.push(`New day: ${d.dayName} (${d.exercises.length} exercise${d.exercises.length === 1 ? "" : "s"})`); continue; }
      const added = d.exercises.filter((e) => !o.exercises.some((x) => x.exerciseId === e.exerciseId)).map((e) => e.exerciseName);
      const removed = o.exercises.filter((e) => !d.exercises.some((x) => x.exerciseId === e.exerciseId)).map((e) => e.exerciseName);
      const changed = d.exercises.filter((e) => { const x = o.exercises.find((y) => y.exerciseId === e.exerciseId); return x && exSig(x) !== exSig(e); }).map((e) => e.exerciseName);
      const moved = d.weekday !== undefined && d.weekday !== wd[o.id];
      const reordered = !added.length && !removed.length && d.exercises.map((e) => e.exerciseId).join() !== o.exercises.map((e) => e.exerciseId).join();
      const bits = [
        added.length && `adds ${added.join(", ")}`,
        removed.length && `removes ${removed.join(", ")}`,
        changed.length && `changes ${changed.join(", ")}`,
        reordered && "new order",
        moved && `moves to ${WEEKDAYS[d.weekday!]}`,
        d.focus !== o.focus && "new focus",
      ].filter(Boolean);
      if (bits.length) lines.push(`${d.dayName}: ${bits.join("; ")}`);
    }
    for (const o of old) if (!r.days.some((d) => d.id === o.id)) lines.push(`Removes day: ${o.dayName}`);
    if (lines.length) routines.push({ label: r.label, lines });
  }
  const have = new Set(p.workoutHistory.map(workoutKey));
  const newWorkouts = imp.workouts.filter((w) => !have.has(workoutKey(w))).length;
  return { routines, newWorkouts, skippedWorkouts: imp.workouts.length - newWorkouts, hasChanges: routines.length > 0 || newWorkouts > 0 };
}

/** The profile with the file's routines in place and its new workouts added. */
export function applyTrainingImport(p: UserProfile, imp: TrainingImport): UserProfile {
  const preview = previewImport(p, imp);
  const changedLabels = new Set(preview.routines.map((r) => r.label));
  let routineDays = p.routineDays;
  let qp: QuarterPlanConfig = p.quarterPlan;
  for (const r of imp.routines) {
    if (!changedLabels.has(r.label)) continue;
    if (r.target.kind === "default") routineDays = r.days;
    else if (r.target.kind === "phase") qp = { ...qp, phaseRoutines: { ...(qp.phaseRoutines ?? {}), [r.target.id]: r.days } };
    else qp = { ...qp, weekRoutines: { ...(qp.weekRoutines ?? {}), [String(r.target.week)]: r.days } };
  }
  const have = new Set(p.workoutHistory.map(workoutKey));
  const fresh = imp.workouts.filter((w) => !have.has(workoutKey(w)));
  const workoutHistory = [...fresh, ...p.workoutHistory].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return { ...p, routineDays, quarterPlan: qp, workoutHistory };
}
