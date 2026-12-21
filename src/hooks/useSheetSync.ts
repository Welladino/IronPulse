/* Runs the sync with the user's sheet: right after sign-in, a few seconds after each change,
 * when the tab is hidden with unsaved changes, and when the user comes back after a while. */
import { useCallback, useEffect, useRef, useState } from "react";
import { AppStore } from "../types";
import { BridgeError } from "../data/bridge";
import { applySync, syncWithSheet } from "../data/sync";

export type SyncState = { status: "idle" | "syncing" | "error" | "offline"; message?: string };

const AFTER_CHANGE_MS = 8000;
const REFRESH_AFTER_MS = 2 * 60 * 1000;

export function useSheetSync(store: AppStore, setStore: (fn: (prev: AppStore) => AppStore) => void, enabled: boolean) {
  const storeRef = useRef(store);
  storeRef.current = store;
  const busy = useRef(false);
  const again = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const [state, setState] = useState<SyncState>({ status: "idle" });

  const run = useCallback(async () => {
    if (!enabled) return;
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    setState({ status: "syncing" });
    try {
      do {
        again.current = false;
        const result = await syncWithSheet(() => storeRef.current);
        setStore((prev) => applySync(prev, result));
      } while (again.current);
      setState({ status: "idle" });
    } catch (err) {
      const code = err instanceof BridgeError ? err.code : "error";
      setState({ status: code === "offline" ? "offline" : "error", message: err instanceof Error ? err.message : "Sync failed." });
    } finally {
      busy.current = false;
    }
  }, [enabled, setStore]);

  // First sync after signing in.
  useEffect(() => {
    if (enabled) run();
  }, [enabled, run]);

  // A few seconds after a change.
  useEffect(() => {
    if (!enabled || !store.dirtyAt) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(run, AFTER_CHANGE_MS);
    return () => window.clearTimeout(timer.current);
  }, [enabled, store.dirtyAt, run]);

  // Leaving the tab with unsaved changes, or coming back after a while.
  useEffect(() => {
    if (!enabled) return;
    const onVis = () => {
      const s = storeRef.current;
      if (document.visibilityState === "hidden" && s.dirtyAt) run();
      if (document.visibilityState === "visible" && (!s.lastSheetSyncAt || Date.now() - Date.parse(s.lastSheetSyncAt) > REFRESH_AFTER_MS)) run();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [enabled, run]);

  return { state, syncNow: run };
}
