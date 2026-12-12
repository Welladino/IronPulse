/* Keep this device and the user's IronPulse sheet in step.
 * Only new or changed workouts and new chat messages are sent each time; the sheet keeps everything,
 * and anything removed here is only marked deleted there. Apple Watch data stays on this device. */
import { AppStore, ChatMessage, LoggedWorkout, UserProfile } from "../types";
import { callBridge } from "./bridge";
import { normalizeProfile } from "./storage";

const SYNCED_KEY = "ironpulse_synced_v1";

type Synced = {
  sheetId?: string;
  /** workout id → fingerprint of what the sheet has */
  w: Record<string, string>;
  /** chat message id → profile id */
  c: Record<string, string>;
  /** profile ids the sheet had */
  p?: string[];
};

export type SheetInfo = { id: string; name: string };

function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(36)}.${text.length.toString(36)}`;
}
const fp = (w: LoggedWorkout) => fingerprint(JSON.stringify(w));

function loadSynced(): Synced {
  try {
    const s = JSON.parse(localStorage.getItem(SYNCED_KEY) || "null");
    if (s && typeof s === "object" && s.w && s.c) return s;
  } catch {
    // start over
  }
  return { w: {}, c: {} };
}

function saveSynced(s: Synced) {
  try {
    localStorage.setItem(SYNCED_KEY, JSON.stringify(s));
  } catch {
    // ignore quota errors; the next push just sends more
  }
}

/** Note what the sheet now holds, so the next sync can tell new from deleted. */
export function rememberSynced(profiles: UserProfile[], sheetId?: string) {
  const s: Synced = { sheetId, w: {}, c: {}, p: profiles.map((p) => p.id) };
  for (const p of profiles) {
    for (const w of p.workoutHistory) s.w[w.id] = fp(w);
    for (const m of p.chatHistory) s.c[m.id] = p.id;
  }
  saveSynced(s);
}

export function forgetSynced() {
  try {
    localStorage.removeItem(SYNCED_KEY);
  } catch {
    // ignore
  }
}

/** The parts of a profile that live in the Profiles tab (history and chat get their own tabs). */
function coreOf(p: UserProfile) {
  const { workoutHistory: _w, chatHistory: _c, health: _h, ...core } = p;
  return core;
}

/** Send what changed since the last sync. `full` sends everything (first sync to a sheet). */
export async function pushStore(store: AppStore, opts: { full?: boolean } = {}): Promise<{ syncedAt: string; sheet?: SheetInfo }> {
  const synced = opts.full ? { w: {}, c: {} } : loadSynced();
  const profiles = store.profiles.map((p) => {
    const workouts = p.workoutHistory.filter((w) => synced.w[w.id] !== fp(w));
    const ids = new Set(p.chatHistory.map((m) => m.id));
    const clearChat = Object.entries(synced.c).some(([id, owner]) => owner === p.id && !ids.has(id));
    const chat: ChatMessage[] = clearChat ? p.chatHistory : p.chatHistory.filter((m) => !synced.c[m.id]);
    return {
      id: p.id,
      name: p.name,
      core: coreOf(p),
      workouts,
      workoutIds: p.workoutHistory.map((w) => w.id),
      chat,
      clearChat,
    };
  });
  const r = await callBridge<{ ok: boolean; syncedAt: string; sheet?: SheetInfo }>("push", { profiles, allProfiles: true });
  rememberSynced(store.profiles, r.sheet?.id);
  return { syncedAt: r.syncedAt, sheet: r.sheet };
}

/** Everything in the sheet, as profiles. Keeps this device's Apple Watch data. Call rememberSynced once merged. */
export async function pullStore(local: UserProfile[] = []): Promise<{ profiles: UserProfile[]; sheet?: SheetInfo; syncedAt: string }> {
  const r = await callBridge<{ ok: boolean; profiles: Partial<UserProfile>[]; sheet?: SheetInfo; syncedAt: string }>("pull");
  const health = new Map(local.map((p) => [p.id, p.health]));
  const profiles = (Array.isArray(r.profiles) ? r.profiles : []).map((raw) => {
    const p = normalizeProfile(raw);
    const h = health.get(p.id);
    return h ? { ...p, health: h } : p;
  });
  return { profiles, sheet: r.sheet, syncedAt: r.syncedAt };
}

export function syncedSheetId(): string | undefined {
  return loadSynced().sheetId;
}

/**
 * Combine this device's profiles with the sheet's.
 * - `localChanged`: this device has edits the sheet hasn't seen, so its plan and settings win.
 * - Workouts and chat are combined by id. Something missing on one side counts as deleted only if
 *   the last sync had it; otherwise it's new and is kept.
 * - `firstLink`: this device has never synced with this sheet, so nothing counts as deleted.
 */
export function mergeProfiles(local: UserProfile[], remote: UserProfile[], localChanged: boolean, firstLink: boolean): UserProfile[] {
  const synced: Synced = firstLink ? { w: {}, c: {}, p: [] } : loadSynced();
  const knownProfiles = new Set(synced.p ?? []);
  const remoteById = new Map(remote.map((p) => [p.id, p]));
  const out: UserProfile[] = [];

  // A fresh device with nothing on it just takes the sheet.
  if (remote.length && !hasLocalData(local) && !localChanged) return remote.map((r) => ({ ...r, health: local.find((l) => l.id === r.id)?.health ?? r.health }));
  if (firstLink && remote.length && !hasLocalData(local)) return remote;

  for (const l of local) {
    const r = remoteById.get(l.id);
    if (!r) {
      // Deleted on another device, unless this device changed since.
      if (knownProfiles.has(l.id) && !localChanged) continue;
      out.push(l);
      continue;
    }
    const base = localChanged ? l : { ...r, health: l.health };
    out.push({ ...base, workoutHistory: mergeById(l.workoutHistory, r.workoutHistory, synced.w, fp), chatHistory: mergeChat(l, r, synced.c) });
  }
  for (const r of remote) {
    if (local.some((l) => l.id === r.id)) continue;
    if (knownProfiles.has(r.id)) continue; // deleted on this device
    out.push(r);
  }
  return out.length ? out : local;
}

function mergeById(local: LoggedWorkout[], remote: LoggedWorkout[], seen: Record<string, string>, print: (w: LoggedWorkout) => string): LoggedWorkout[] {
  const remoteById = new Map(remote.map((w) => [w.id, w]));
  const out: LoggedWorkout[] = [];
  for (const w of local) {
    const r = remoteById.get(w.id);
    const unchangedHere = seen[w.id] !== undefined && seen[w.id] === print(w);
    if (!r) {
      if (unchangedHere) continue; // deleted on another device
      out.push(w);
    } else {
      out.push(unchangedHere ? r : w); // edited on another device, or edited here
    }
  }
  for (const r of remote) {
    if (local.some((w) => w.id === r.id)) continue;
    if (seen[r.id] !== undefined) continue; // deleted on this device
    out.push(r);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

function mergeChat(l: UserProfile, r: UserProfile, seen: Record<string, string>): ChatMessage[] {
  const localIds = new Set(l.chatHistory.map((m) => m.id));
  const remoteIds = new Set(r.chatHistory.map((m) => m.id));
  const clearedHere = Object.entries(seen).some(([id, owner]) => owner === l.id && !localIds.has(id));
  // Messages never change, so one the sheet had and no longer has was cleared on another device.
  const out = l.chatHistory.filter((m) => remoteIds.has(m.id) || seen[m.id] === undefined);
  for (const m of r.chatHistory) {
    if (localIds.has(m.id)) continue;
    if (seen[m.id] !== undefined || clearedHere) continue;
    out.push(m);
  }
  return out.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/** True when this device has anything worth keeping (a plan, history or chat). */
export function hasLocalData(profiles: UserProfile[]): boolean {
  return profiles.some((p) => p.workoutHistory.length > 0 || p.chatHistory.length > 0 || p.routineDays.some((d) => d.exercises.length > 0));
}

/** Read profiles from an old IronPulse sheet (the earlier, URL-only script). Read-only. */
export async function readOldSheet(url: string): Promise<UserProfile[]> {
  let res: Response;
  try {
    res = await fetch(`${url}?action=pull`, { credentials: "omit", redirect: "follow" });
  } catch {
    throw new Error("Couldn't reach the old sheet.");
  }
  const data = await res.json().catch(() => null);
  if (!data || !data.ok) throw new Error("That old sheet didn't answer. Check the address.");
  const raw: Partial<UserProfile>[] = Array.isArray(data.profiles) ? data.profiles : data.profile ? [data.profile] : [];
  return raw.map((p) => normalizeProfile(p));
}

export type SyncResult = { base: AppStore; profiles: UserProfile[]; sheet?: SheetInfo; syncedAt: string };

/** One full sync: read the sheet, combine with this device, and send back whatever the sheet is missing. */
export async function syncWithSheet(getStore: () => AppStore): Promise<SyncResult> {
  const pulled = await pullStore(getStore().profiles);
  const latest = getStore();
  const firstLink = syncedSheetId() !== pulled.sheet?.id;
  const localChanged = !!latest.dirtyAt || (firstLink && hasLocalData(latest.profiles));
  const profiles = mergeProfiles(latest.profiles, pulled.profiles, localChanged, firstLink);
  let syncedAt = pulled.syncedAt;
  if (localChanged || firstLink || pulled.profiles.length === 0) {
    syncedAt = (await pushStore({ ...latest, profiles }, { full: firstLink })).syncedAt;
  } else {
    rememberSynced(profiles, pulled.sheet?.id);
  }
  return { base: latest, profiles, sheet: pulled.sheet, syncedAt };
}

/** Put a sync result into the store. Edits made while the sync ran win, and stay marked for the next one. */
export function applySync(prev: AppStore, r: SyncResult): AppStore {
  const editedMeanwhile = prev.profiles !== r.base.profiles;
  const profiles = editedMeanwhile ? mergeProfiles(prev.profiles, r.profiles, true, false) : r.profiles;
  return {
    ...prev,
    profiles,
    activeProfileId: profiles.some((p) => p.id === prev.activeProfileId) ? prev.activeProfileId : profiles[0]?.id ?? prev.activeProfileId,
    sheet: r.sheet ?? prev.sheet,
    lastSheetSyncAt: r.syncedAt,
    dirtyAt: editedMeanwhile ? prev.dirtyAt ?? new Date().toISOString() : prev.dirtyAt === r.base.dirtyAt ? undefined : prev.dirtyAt,
  };
}
