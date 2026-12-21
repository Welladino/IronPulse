/* Track schedule: which weekdays each track trains on, and the week's sessions that come from them.
 * Depends only on types, so the planner, the rotation and the UI can all use it without importing each other. */
import type { TrainingTrack, TrainingTrackType } from "../types";

export const SPREAD: Record<number, number[]> = { 0: [], 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

export const hasOwnDays = (t: TrainingTrack) => t.enabled && t.scheduleMode === "dedicated_days";

/** Cardio and stretching tracks can have their own days and also be part of the other sessions. */
export const canAlsoBeEverySession = (t: TrainingTrack) => t.type === "Stamina & Cardio" || t.type === "Stretching & Flexibility";

/** True when the track adds a warm-up or finisher to sessions: every session, or (with its own days too) the other sessions. */
export const isAddon = (t: TrainingTrack) => t.enabled && (!hasOwnDays(t) || (!!t.alsoEverySession && canAlsoBeEverySession(t)));

/** Weekdays a lifting session is on: sessions there are at the gym. */
export function liftingDays(tracks: TrainingTrack[]): Set<number> {
  const map = trackDays(tracks);
  return new Set(tracks.filter((t) => hasOwnDays(t) && t.type === "Strength & Conditioning").flatMap((t) => map[t.id] ?? []));
}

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
export const SESSION_ORDER: TrainingTrackType[] = ["Strength & Conditioning", "Stamina & Cardio", "Injury Rehab & Mobility", "Stretching & Flexibility"];

export interface WeeklySession {
  weekday: number;
  track: TrainingTrack;
  /** Done away from the gym: the athlete marked this day "No gym" and nothing is lifted that day. */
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
  const lifting = liftingDays(tracks);
  return tracks
    .filter((t) => t.enabled && hasOwnDays(t))
    .flatMap((t) => (map[t.id] ?? []).map((weekday) => ({ weekday, track: t, ...(canBeAway(t) && (t.awayDays ?? []).includes(weekday) && !lifting.has(weekday) ? { away: true } : {}) })))
    .sort((a, b) => a.weekday - b.weekday || SESSION_ORDER.indexOf(a.track.type) - SESSION_ORDER.indexOf(b.track.type));
}
