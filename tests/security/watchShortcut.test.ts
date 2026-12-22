/* The Watch shortcut (apps-script/Code.gs, watch_): it can't sign in, so it carries a shortcut key that allows only
 * the watch steps. Sheet storage is replaced with memory here (tests/helpers/appsScript.ts). */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadScript } from "../helpers/appsScript";

const PLAN = {
  v: 1,
  sessions: [
    {
      id: "d1:3", dayId: "d1", key: "D9", name: "Push A", week: 3, date: "2026-12-22", weekday: 1, minutes: 30,
      ex: [
        { id: "bench", name: "Bench Press", block: "main", muscles: ["chest"], equipment: "barbell", rest: 90, change: 120, sets: [[40, 8, 0], [40, 8, 0]] },
        { id: "plank", name: "Plank", block: "core", muscles: ["abdominals"], equipment: null, rest: 30, change: 60, timed: true, sets: [[0, 0, 45]] },
      ],
    },
    { id: "d2:3", dayId: "d2", key: "D10", name: "Pull A", week: 3, date: "2026-12-24", weekday: 3, minutes: 30, ex: [{ id: "row", name: "Row", block: "main", muscles: ["lats"], equipment: "cable", rest: 60, change: 60, sets: [[30, 10, 0]] }] },
  ],
};

function watchScript() {
  const s = loadScript({ props: { SHORTCUT_KEY: "ipk_secret" } });
  let state: unknown = null;
  const saved: { profileId: string; w: any }[] = [];
  const logged: unknown[] = [];
  s.set("watchPlan_", () => ({ profileId: "p1", unit: "kg", plan: PLAN }));
  s.set("watchToday_", () => "2026-12-22");
  s.set("watchState_", () => {
    const st: any = state ? JSON.parse(JSON.stringify(state)) : {};
    if (!Array.isArray(st.done)) st.done = [];
    if (!st.s) st.s = null;
    return st;
  });
  s.set("watchSetState_", (st: unknown) => { state = JSON.parse(JSON.stringify(st)); });
  s.set("watchSaveWorkout_", (profileId: string, w: unknown) => saved.push({ profileId, w }));
  s.set("watchLog_", (...a: unknown[]) => logged.push(a));
  const tap = (extra: Record<string, unknown> = {}) => s.post({ action: "watch", key: "ipk_secret", choice: "", value: "", ...extra });
  return { s, tap, saved, logged };
}

describe("Watch shortcut key", () => {
  it("refuses a missing or wrong key, and says how to fix it", () => {
    const s = loadScript({ props: { SHORTCUT_KEY: "ipk_secret" } });
    for (const key of [undefined, "", "ipk_wrong", "ipk_secre", 42]) {
      const r = s.post({ action: "watch", key });
      assert.equal(r.ok, false, String(key));
      assert.equal(r.error, "bad-key");
      assert.equal(r.kind, "done");
    }
  });

  it("refuses everything when no key was ever made", () => {
    assert.equal(loadScript().post({ action: "watch", key: "" }).error, "bad-key");
  });

  it("can't be used for sync or AI", () => {
    const s = loadScript({ props: { SHORTCUT_KEY: "ipk_secret" } });
    for (const action of ["pull", "push", "ai", "whoami", "watchkey"]) {
      assert.equal(s.post({ action, key: "ipk_secret", session: "ipk_secret" }).error, "not-signed-in", action);
    }
  });

  it("is made and replaced only with a signed-in session", () => {
    const s = loadScript();
    const a = s.post({ action: "watchkey", session: s.session() });
    assert.match(a.key, /^ipk_[0-9a-f]{64}$/);
    assert.equal(s.post({ action: "watchkey", session: s.session() }).key, a.key);
    const b = s.post({ action: "watchkey", session: s.session(), reset: true });
    assert.notEqual(b.key, a.key);
    assert.equal(s.post({ action: "watch", key: a.key }).error, "bad-key");
  });
});

describe("Watch session, one tap at a time", () => {
  it("offers today's session, then logs each set and saves a workout", () => {
    const { tap, saved, logged } = watchScript();
    let r = tap();
    assert.equal(r.kind, "menu");
    assert.match(r.prompt, /^Today · Push A/);
    assert.deepEqual(r.options, ["Start Push A", "Another day…", "Cancel"]);

    r = tap({ choice: "Start Push A" });
    assert.equal(r.kind, "done");
    assert.match(r.prompt, /Push A started/);
    assert.match(r.prompt, /Bench Press · set 1 of 2\n40 kg × 8 reps/);

    r = tap();
    assert.equal(r.kind, "menu");
    assert.deepEqual(r.options, ["Done", "Change…", "More…"]);
    r = tap({ choice: "Done" });
    assert.match(r.prompt, /Saved 40 kg × 8 reps/);
    assert.match(r.prompt, /Rest 1:30/);

    // Change: weight, then reps.
    tap();
    r = tap({ choice: "Change…" });
    assert.equal(r.kind, "number");
    assert.equal(r.default, 40);
    r = tap({ value: "42.5" });
    assert.equal(r.kind, "number");
    assert.match(r.prompt, /Reps/);
    r = tap({ value: "7" });
    assert.match(r.prompt, /Saved 42.5 kg × 7 reps/);
    assert.match(r.prompt, /Rest 2:00/); // moving on to the next movement

    // A timed movement asks for seconds.
    tap();
    r = tap({ choice: "Change…" });
    assert.match(r.prompt, /Seconds/);
    r = tap({ value: "50" });
    assert.equal(r.kind, "menu", "last set done: asks how it felt");
    assert.deepEqual(r.options, ["Easy", "Normal", "Hard"]);

    r = tap({ choice: "Hard" });
    assert.match(r.prompt, /Push A done/);
    assert.equal(saved.length, 1);
    const w = saved[0].w;
    assert.equal(saved[0].profileId, "p1");
    assert.equal(w.source, "watch");
    assert.equal(w.dayName, "Push A");
    assert.equal(w.weekNumber, 3);
    assert.equal(w.totalVolume, 40 * 8 + 42.5 * 7);
    assert.deepEqual(w.exercises[0].sets.map((t: any) => [t.weight, t.reps, t.completed, t.rpe]), [[40, 8, true, 9], [42.5, 7, true, 9]]);
    assert.equal(w.exercises[1].timed, true);
    assert.equal(w.exercises[1].sets[0].seconds, 50);
    assert.equal(logged.length, 3);

    // Done today: the next tap offers what's left.
    r = tap();
    assert.match(r.prompt, /Nothing planned today/);
    assert.deepEqual(r.options, ["D10 · Thu · Pull A", "Cancel"]);
  });

  it("an answer that doesn't match the question starts over instead of guessing", () => {
    const { tap } = watchScript();
    tap();
    const r = tap({ choice: "Start Something Else" });
    assert.equal(r.kind, "menu");
    assert.match(r.prompt, /^Today · Push A/);
  });

  it("skips, adds sets, and discards a session with nothing done", () => {
    const { tap, saved } = watchScript();
    tap();
    tap({ choice: "Start Push A" });
    tap();
    let r = tap({ choice: "More…" });
    assert.deepEqual(r.options, ["Skip this set", "Skip Bench Press", "Add a set", "Finish session", "Back"]);
    r = tap({ choice: "Add a set" });
    assert.match(r.prompt, /3 sets/);
    tap();
    tap({ choice: "More…" });
    r = tap({ choice: "Finish session" });
    assert.deepEqual(r.options, ["Discard session", "Back"]);
    r = tap({ choice: "Discard session" });
    assert.match(r.prompt, /discarded/);
    assert.equal(saved.length, 0);
  });

  it("a bad number is asked again", () => {
    const { tap } = watchScript();
    tap();
    tap({ choice: "Start Push A" });
    tap();
    tap({ choice: "Change…" });
    const r = tap({ value: "abc" });
    assert.equal(r.kind, "number");
    assert.match(r.prompt, /isn't a number/);
  });
});
