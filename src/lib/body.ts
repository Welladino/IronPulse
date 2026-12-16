/* Body check: measurements, the numbers worked out from them, and what they mean for training.
 * Stored in kg and cm. People on lbs see lbs and inches. */
import type { BodyEntry, BodyProfile, Lever, UserProfile } from "../types";

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export const lengthUnit = (unit: UserProfile["unit"]) => (unit === "lbs" ? "in" : "cm");

/** Shown in the person's units, rounded for display. */
export const toWeightUnit = (kg: number, unit: UserProfile["unit"]) => (unit === "lbs" ? kg / KG_PER_LB : kg);
export const fromWeightUnit = (v: number, unit: UserProfile["unit"]) => (unit === "lbs" ? v * KG_PER_LB : v);
export const toLengthUnit = (cm: number, unit: UserProfile["unit"]) => (unit === "lbs" ? cm / CM_PER_IN : cm);
export const fromLengthUnit = (v: number, unit: UserProfile["unit"]) => (unit === "lbs" ? v * CM_PER_IN : v);

export const round1 = (n: number) => Math.round(n * 10) / 10;

const ok = (n: number | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** The newest entry, with any field it left out filled in from older ones. */
export function latestBody(body?: BodyProfile): BodyEntry | null {
  const entries = [...(body?.entries ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  if (!entries.length) return null;
  const out: BodyEntry = { ...entries[entries.length - 1] };
  for (let i = entries.length - 2; i >= 0; i--) {
    const e = entries[i];
    out.weightKg ??= e.weightKg;
    out.waistCm ??= e.waistCm;
    out.neckCm ??= e.neckCm;
    out.hipCm ??= e.hipCm;
  }
  return out;
}

/** Waist divided by height. Under 0.5 is the usual healthy range. */
export function waistToHeight(waistCm?: number, heightCm?: number): number | null {
  return ok(waistCm) && ok(heightCm) ? waistCm / heightCm : null;
}

/** US Navy tape formula, in inches. About ±3–4% against a lab test. */
export function bodyFatNavy(sex: BodyProfile["sex"], heightCm?: number, waistCm?: number, neckCm?: number, hipCm?: number): number | null {
  if (!sex || !ok(heightCm) || !ok(waistCm) || !ok(neckCm)) return null;
  const h = heightCm / CM_PER_IN, w = waistCm / CM_PER_IN, n = neckCm / CM_PER_IN;
  let bf: number;
  if (sex === "male") {
    if (w - n <= 0) return null;
    bf = 86.01 * Math.log10(w - n) - 70.041 * Math.log10(h) + 36.76;
  } else {
    if (!ok(hipCm)) return null;
    const hip = hipCm / CM_PER_IN;
    if (w + hip - n <= 0) return null;
    bf = 163.205 * Math.log10(w + hip - n) - 97.684 * Math.log10(h) - 78.387;
  }
  return bf > 2 && bf < 60 ? bf : null;
}

/** Everything worked out from the latest measurements. Missing inputs give null. */
export function bodyNumbers(body?: BodyProfile) {
  const e = latestBody(body);
  const h = body?.heightCm;
  const whtr = waistToHeight(e?.waistCm, h);
  const bf = bodyFatNavy(body?.sex, h, e?.waistCm, e?.neckCm, e?.hipCm);
  const lean = bf !== null && ok(e?.weightKg) ? e!.weightKg! * (1 - bf / 100) : null;
  const ffmi = lean !== null && ok(h) ? lean / (h / 100) ** 2 : null;
  return { entry: e, whtr, bodyFat: bf, leanKg: lean, ffmi };
}

export function whtrLabel(r: number) {
  return r < 0.4 ? "Below the usual range" : r < 0.5 ? "Healthy range" : r < 0.6 ? "Above 0.5: worth bringing down" : "Well above 0.5";
}

/** Short notes on how the person's build and appetite change training. Used on the Profile card and in AI prompts. */
export function buildNotes(body?: BodyProfile): string[] {
  const out: string[] = [];
  const b = body?.build ?? {};
  if (b.thighs === "long") out.push("Long thighs: box, high-bar or heels-raised squats suit you");
  if (b.thighs === "short") out.push("Short thighs: deep, upright squats come easily");
  if (b.arms === "long") out.push("Long arms: deadlifts suit you; pressing has a longer path");
  if (b.arms === "short") out.push("Short arms: strong bench; sumo or trap-bar deadlifts suit you");
  if (b.torso === "long") out.push("Long torso: stays upright in squats; watch the low back in hinges");
  if (b.torso === "short") out.push("Short torso: leans forward more in squats");
  const a = body?.appetite ?? {};
  if (a.gain === "easily") out.push("Gains weight easily");
  if (a.gain === "hard") out.push("Finds it hard to gain weight");
  if (a.hunger === "high") out.push("Often hungry");
  if (a.hunger === "low") out.push("Small appetite");
  return out;
}

export const LEVER_OPTIONS: { value: Lever; label: string }[] = [
  { value: "short", label: "Short" },
  { value: "average", label: "Average" },
  { value: "long", label: "Long" },
];

/** Estimated one-rep max from a hard set (Epley). Only reliable up to about 10 reps. */
export function estimated1RM(weight?: number, reps?: number): number | null {
  if (!ok(weight) || !ok(reps)) return null;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}
