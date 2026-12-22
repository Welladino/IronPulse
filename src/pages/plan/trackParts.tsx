/* Shared pieces of the Tracks step: track icons and colours, the row summary, the +/− stepper and the phase bar. */
import React from "react";
import { Dumbbell, Flame, HeartPulse, Minus, Plus, StretchHorizontal, Sunrise } from "lucide-react";
import { PhaseDraft, TrainingTrack, TrainingTrackType, UserProfile } from "../../types";
import { dayList } from "../../planning/weeks";
import { hasOwnDays } from "../../planning/schedule";
import { phaseClass } from "../../planning/phases";

export const ICON: Record<TrainingTrackType, React.ComponentType<{ className?: string }>> = {
  "Strength & Conditioning": Dumbbell,
  "Stamina & Cardio": Flame,
  "Injury Rehab & Mobility": HeartPulse,
  "Stretching & Flexibility": StretchHorizontal,
  "Session Warm-up": Sunrise,
};
export const KIND: Record<TrainingTrackType, string> = {
  "Strength & Conditioning": "s",
  "Stamina & Cardio": "c",
  "Injury Rehab & Mobility": "m",
  "Stretching & Flexibility": "f",
  "Session Warm-up": "w",
};
export const iconClass = (t: TrainingTrack) => `ip-pl-track-ic is-${KIND[t.type] ?? "s"}`;

export type Update = (fn: (p: UserProfile) => UserProfile, affectsRoutine?: boolean) => void;

/** One-line description of a track for its row. */
/** Short names for kinds of session, for one-line summaries. */
const SHORT: Record<TrainingTrackType, string> = { "Strength & Conditioning": "strength", "Stamina & Cardio": "cardio", "Injury Rehab & Mobility": "rehab", "Stretching & Flexibility": "stretching", "Session Warm-up": "warm-up" };

export function summary(t: TrainingTrack, days: number[]) {
  if (!t.enabled) return "Off — not in your week";
  if (t.warmupFor) return t.warmupFor.length ? `${t.addonMinutes ?? 10}-min warm-up before ${t.warmupFor.map((ty) => SHORT[ty]).join(", ")}` : "In no session yet";
  if (!hasOwnDays(t)) return `${t.addonMinutes ?? 10}-min ${t.addonWhen === "finisher" ? "finisher" : "warm-up"} every session`;
  return days.length ? `${days.length} day${days.length === 1 ? "" : "s"}: ${dayList(days)}${t.alsoEverySession && t.type !== "Strength & Conditioning" ? ` · ${t.addonMinutes ?? 10}-min ${t.addonWhen === "finisher" ? "finisher" : "warm-up"} on other days` : ""}${t.awayDays?.length ? ` · no gym ${dayList(t.awayDays.filter((d) => days.includes(d)))}` : ""}` : "No days picked yet";
}

/** A bar of the 12 weeks, one coloured segment per phase. */
export function PhaseBar({ drafts, empty }: { drafts: PhaseDraft[]; empty?: string }) {
  if (!drafts.length) return <div className="ip-pl-phasebar"><span className="ip-pl-phX">{empty ?? "—"}</span></div>;
  return (
    <div className="ip-pl-phasebar" style={{ gridTemplateColumns: drafts.map((d) => `${Math.max(1, d.weeks)}fr`).join(" ") }}>
      {drafts.map((d, i) => (
        <span key={i} className={phaseClass(i, d.light)} title={`${d.name} · ${d.weeks} week${d.weeks === 1 ? "" : "s"} · ${d.split}`}>
          {d.weeks >= 2 ? (d.light ? "Lighter" : d.split.replace("Push / Pull / Legs", "PPL").replace("Body-Part (Bro) Split", "Body part")) : ""}
        </span>
      ))}
    </div>
  );
}

export function Stepper({ value, label, min, max, onChange, format }: { value: number; label: string; min: number; max: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <div className="ip-pl-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus /></button>
      <output aria-live="polite">{format(value)}</output>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus /></button>
    </div>
  );
}
