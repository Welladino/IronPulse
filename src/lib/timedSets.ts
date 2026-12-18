/* Timed movements (planks, carries, foam rolling, stretches, cardio, yoga) are logged in seconds, not reps.
   A movement is timed when its tags say so (lib/exerciseTags.ts) or its target is a time ("45s", "10 min"). */
import type { ExerciseDBItem } from "../types";
import { exerciseTags } from "./exerciseTags";

/** Seconds in a target such as "45s", "30–45 sec", "10 min", "1:30" or "1 min 30s"; null when it isn't a time. */
export function parseSeconds(target: string | undefined): number | null {
  const t = (target ?? "").toLowerCase().trim();
  if (!t) return null;
  const clock = t.match(/(\d+):(\d{2})/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  const both = t.match(/(\d+(?:\.\d+)?)\s*(?:min|m)\w*\s+(\d+)\s*(?:s|sec)/);
  if (both) return Math.round(Number(both[1]) * 60 + Number(both[2]));
  // A range takes its top: "30-45s" → 45.
  const unit = t.match(/(\d+(?:\.\d+)?)\s*(sec|s\b|seconds?|min|minutes?|m\b)/);
  if (!unit) return null;
  const nums = t.slice(0, (unit.index ?? 0) + unit[1].length).match(/\d+(?:\.\d+)?/g)!;
  const n = Number(nums[nums.length - 1]);
  return Math.round(unit[2].startsWith("m") ? n * 60 : n);
}

/** Whether a movement is logged by time. */
export function isTimed(dbItem: ExerciseDBItem | undefined, target?: string): boolean {
  if (parseSeconds(target) !== null) return true;
  if (target && /\d/.test(target)) return false;
  return !!dbItem && exerciseTags(dbItem).measure === "time";
}

/** 45 → "45s", 90 → "1:30", 600 → "10 min". */
export function formatSeconds(s: number): string {
  const n = Math.max(0, Math.round(s));
  if (n < 60) return `${n}s`;
  if (n % 60 === 0) return `${n / 60} min`;
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}

/** A set as text: "60 kg × 8", "8 reps", "45s" or "20 kg × 40s". */
export function setText(s: { weight: number; reps: number; seconds?: number }, unit?: string): string {
  const load = s.weight > 0 ? `${s.weight}${unit ? ` ${unit}` : ""} × ` : "";
  if (s.seconds) return `${load}${formatSeconds(s.seconds)}`;
  return s.weight > 0 ? `${load}${s.reps}` : `${s.reps} reps`;
}
