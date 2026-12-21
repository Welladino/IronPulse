/* Combining this device with the sheet (src/data/sync.ts). Two devices edit the same sheet, so this decides
 * what's new, what was deleted elsewhere, and who wins. Getting it wrong loses workouts. */
import { storage } from "../../helpers/browser";
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { forgetSynced, mergeProfiles, rememberSynced } from "../../../src/data/sync";
import { createBlankProfile } from "../../../src/data/storage";
import type { ChatMessage, LoggedWorkout, UserProfile } from "../../../src/types";

const wk = (id: string, date = "2026-03-02", dayName = "A"): LoggedWorkout =>
  ({ id, date: `${date}T00:00:00.000Z`, dayName, weekNumber: 1, durationMinutes: 40, totalVolume: 0, exercises: [] }) as LoggedWorkout;
const msg = (id: string, t: string): ChatMessage => ({ id, role: "user", text: id, timestamp: `2026-03-02T00:00:0${t}.000Z` }) as ChatMessage;
function profile(workouts: LoggedWorkout[], chat: ChatMessage[] = [], id = "p1"): UserProfile {
  const p = createBlankProfile("T", 30, ["Strength"]);
  return { ...p, id, workoutHistory: workouts, chatHistory: chat };
}
const ids = (p: UserProfile[]) => p[0].workoutHistory.map((w) => w.id).sort();

beforeEach(() => {
  forgetSynced();
  storage.local.clear();
});

describe("merging this device with the sheet", () => {
  it("a fresh device takes everything from the sheet", () => {
    const out = mergeProfiles([profile([])], [profile([wk("a"), wk("b")])], false, true);
    assert.deepEqual(ids(out), ["a", "b"]);
  });

  it("linking a sheet for the first time never deletes anything", () => {
    const out = mergeProfiles([profile([wk("local")])], [profile([wk("remote")])], true, true);
    assert.deepEqual(ids(out), ["local", "remote"]);
  });

  it("keeps a workout logged here that the sheet hasn't seen yet", () => {
    rememberSynced([profile([wk("a")])], "sheet");
    const out = mergeProfiles([profile([wk("a"), wk("new")])], [profile([wk("a")])], true, false);
    assert.deepEqual(ids(out), ["a", "new"]);
  });

  it("removes a workout deleted on another device", () => {
    rememberSynced([profile([wk("a"), wk("b")])], "sheet");
    const out = mergeProfiles([profile([wk("a"), wk("b")])], [profile([wk("a")])], false, false);
    assert.deepEqual(ids(out), ["a"]);
  });

  it("doesn't bring back a workout deleted on this device", () => {
    rememberSynced([profile([wk("a"), wk("b")])], "sheet");
    const out = mergeProfiles([profile([wk("a")])], [profile([wk("a"), wk("b")])], true, false);
    assert.deepEqual(ids(out), ["a"]);
  });

  it("takes an edit made on another device, and keeps an edit made here", () => {
    rememberSynced([profile([wk("a", "2026-03-02", "old"), wk("b", "2026-03-03", "old")])], "sheet");
    const local = profile([wk("a", "2026-03-02", "old"), wk("b", "2026-03-03", "edited here")]);
    const remote = profile([wk("a", "2026-03-02", "edited there"), wk("b", "2026-03-03", "old")]);
    const out = mergeProfiles([local], [remote], true, false)[0].workoutHistory;
    assert.equal(out.find((w) => w.id === "a")!.dayName, "edited there");
    assert.equal(out.find((w) => w.id === "b")!.dayName, "edited here");
  });

  it("adds new chat messages from both sides, in time order", () => {
    rememberSynced([profile([], [msg("m1", "1")])], "sheet");
    const out = mergeProfiles([profile([], [msg("m1", "1"), msg("here", "3")])], [profile([], [msg("m1", "1"), msg("there", "2")])], true, false);
    assert.deepEqual(out[0].chatHistory.map((m) => m.id), ["m1", "there", "here"]);
  });

  it("keeps Apple Watch data on this device when taking the sheet's version", () => {
    rememberSynced([profile([wk("a")])], "sheet");
    const local = { ...profile([wk("a")]), health: { workouts: [] } as never };
    const out = mergeProfiles([local], [profile([wk("a")])], false, false);
    assert.equal(out[0].health, local.health);
  });
});
