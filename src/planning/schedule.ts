/* Track schedule: which weekdays each track trains on, and the week's sessions that come from them.
 * Depends only on types, so the planner, the rotation and the UI can all use it without importing each other. */
import type { RoutineDay, TrainingTrack, TrainingTrackType, UserProfile } from "../types";

export const SPREAD: Record<number, number[]> = { 0: [], 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

export const hasOwnDays = (t: TrainingTrack) => t.enabled && t.scheduleMode === "dedicated_days" && t.type !== "Session Warm-up";

/** Cardio, stretching and rehab tracks can have their own days and also be part of the other sessions
 *  (say rehab sessions on Tue and Thu, and a short prehab warm-up before the lifts on the other days). */
export const canAlsoBeEverySession = (t: TrainingTrack) => t.type !== "Strength & Conditioning" && t.type !== "Session Warm-up";

/** The session warm-up is always part of every session: it has no days of its own. */
export const isWarmupTrack = (t: Pick<TrainingTrack, "type">) => t.type === "Session Warm-up";

/** The kinds of session in the week, by their track's type: what the session warm-up can go before. */
export const warmupSessionTypes = (tracks: TrainingTrack[]): TrainingTrackType[] =>
  SESSION_ORDER.filter((ty) => ty !== "Session Warm-up" && tracks.some((t) => hasOwnDays(t) && t.type === ty));

/** Whether the session warm-up goes before a session of this kind. A session with no track counts as strength. */
export const warmupBefore = (warm: Pick<TrainingTrack, "warmupFor">, type?: string): boolean =>
  !warm.warmupFor || warm.warmupFor.includes((type ?? "Strength & Conditioning") as TrainingTrackType);

/** Days without the session warm-up's movements in sessions it no longer goes before. Days that don't change are kept. */
export function dropWarmups(days: RoutineDay[], tracks: TrainingTrack[]): RoutineDay[] {
  const warm = tracks.find(isWarmupTrack);
  if (!warm?.warmupFor) return days;
  return days.map((d) => {
    if (warmupBefore(warm, tracks.find((t) => t.name === d.track)?.type)) return d;
    const exercises = d.exercises.filter((e) => !(e.track === warm.name && (e.section ?? "main") === "warmup"));
    return exercises.length === d.exercises.length ? d : { ...d, exercises };
  });
}

/** The whole plan (base days, each phase's days, each week's own version) with dropWarmups applied. */
export function dropWarmupsFromPlan(p: UserProfile): UserProfile {
  const tracks = p.quarterPlan.tracks ?? [];
  const each = (rec?: Record<string, RoutineDay[]>) => rec && Object.fromEntries(Object.entries(rec).map(([k, days]) => [k, dropWarmups(days, tracks)]));
  return {
    ...p,
    routineDays: dropWarmups(p.routineDays, tracks),
    quarterPlan: { ...p.quarterPlan, phaseRoutines: each(p.quarterPlan.phaseRoutines), weekRoutines: each(p.quarterPlan.weekRoutines) },
  };
}

/** True when the track adds a warm-up or finisher to sessions: every session, or (with its own days too) the other sessions. */
export const isAddon = (t: TrainingTrack) => t.enabled && (!hasOwnDays(t) || (!!t.alsoEverySession && canAlsoBeEverySession(t)));

/** Each track's weekdays: the saved ones, else spread out, filling days other tracks left free. */
export function trackDays(tracks: TrainingTrack[]): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  const taken = new Set<number>();
  for (const t of tracks) if (t.days) { out[t.id] = [...t.days].sort((a, b) => a - b); t.days.forEach((d) => hasOwnDays(t) && taken.add(d)); }
  for (const t of tracks) {
    if (out[t.id]) continue;
    const n = Math.max(1, Math.min(7, t.daysPerWeek || 1));
    // The first track spreads out; later ones fill free days, weekend and mid-week first.
    const spread = taken.size === 0 ? SPREAD[n] : [];
    const free = [5, 3, 1, 6, 2, 4, 0].filter((d) => !taken.has(d) && !spread.includes(d));
    const picked = [...spread, ...free].slice(0, n).sort((a, b) => a - b);
    out[t.id] = picked;
    if (hasOwnDays(t)) picked.forEach((d) => taken.add(d));
  }
  return out;
}

/** Tracks with their weekdays written in, and days per week kept in step. */
export function withTrackDays(tracks: TrainingTrack[]): TrainingTrack[] {
  const map = trackDays(tracks);
  return tracks.map((t) => ({ ...t, days: map[t.id], daysPerWeek: Math.max(1, map[t.id].length) }));
}

/** Weekdays with at least one session. */
export function trainingWeekdays(tracks: TrainingTrack[]): number[] {
  const map = trackDays(tracks);
  return [...new Set(tracks.filter(hasOwnDays).flatMap((t) => map[t.id]))].sort((a, b) => a - b);
}

/** The order sessions go in when tracks share a weekday: lifting first, then cardio, then stretching. */
export const SESSION_ORDER: TrainingTrackType[] = ["Strength & Conditioning", "Stamina & Cardio", "Injury Rehab & Mobility", "Stretching & Flexibility", "Session Warm-up"];

export interface WeeklySession {
  weekday: number;
  track: TrainingTrack;
  /** Done away from the gym: the athlete marked this day "No gym", even if they lift that day too. */
  away?: boolean;
}

/** Tracks that can be done away from the gym on their own days. */
export const canBeAway = (t: TrainingTrack) => t.type !== "Strength & Conditioning" && hasOwnDays(t);

/**
 * A week's sessions: one for each track with its own days, on each of its days. Tracks that share a weekday get a
 * session each, in SESSION_ORDER. Every-session tracks go inside these, so they add none.
 */
export function weeklySessions(tracks: TrainingTrack[]): WeeklySession[] {
  const map = trackDays(tracks);
  return tracks
    .filter((t) => t.enabled && hasOwnDays(t))
    .flatMap((t) => (map[t.id] ?? []).map((weekday) => ({ weekday, track: t, ...(canBeAway(t) && (t.awayDays ?? []).includes(weekday) ? { away: true } : {}) })))
    .sort((a, b) => a.weekday - b.weekday || SESSION_ORDER.indexOf(a.track.type) - SESSION_ORDER.indexOf(b.track.type));
}
