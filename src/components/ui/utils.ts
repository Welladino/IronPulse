/* Shared helpers for the UI kit. */
export type Tone = "protein" | "carbs" | "fat" | "fiber" | "volt" | "ember";

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}
