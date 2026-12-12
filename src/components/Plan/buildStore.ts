/* The AI routine build in progress. Kept outside the Plan page so leaving the page and coming back still shows
 * it (a full build takes 1–3 minutes), and so the browser tab's title can say when it's done. */
import { useSyncExternalStore } from "react";

export type BuildState =
  | { status: "idle" }
  | { status: "building"; label: string; steps: string[]; startedAt: number; /** A whole-plan build: the long one. */ long: boolean }
  | { status: "failed"; error: string; label: string };

let state: BuildState = { status: "idle" };
const subs = new Set<() => void>();
let baseTitle: string | null = null;

/** While the tab is in the background, its title says how the build is going, so people can come back when it's done. */
function updateTitle(prev: BuildState, next: BuildState) {
  if (typeof document === "undefined") return;
  if (next.status === "building" && prev.status !== "building") {
    baseTitle = baseTitle ?? document.title;
    document.title = `Building your routine… · ${baseTitle}`;
  } else if (prev.status === "building" && next.status !== "building" && baseTitle) {
    const original = baseTitle;
    if (document.hidden) {
      document.title = next.status === "failed" ? `Routine build failed · ${original}` : `✓ Routine ready · ${original}`;
      const back = () => {
        if (document.hidden) return;
        document.title = original;
        document.removeEventListener("visibilitychange", back);
      };
      document.addEventListener("visibilitychange", back);
    } else {
      document.title = original;
    }
    baseTitle = null;
  }
}

export function setBuild(next: BuildState | ((prev: BuildState) => BuildState)) {
  const prev = state;
  state = typeof next === "function" ? next(prev) : next;
  if (state === prev) return;
  updateTitle(prev, state);
  subs.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export function useBuild() {
  return useSyncExternalStore(subscribe, () => state);
}
