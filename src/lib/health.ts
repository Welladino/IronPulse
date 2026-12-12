/* Apple Health export: read the zip (or export.xml) in the browser and keep a small summary.
 * Nothing is uploaded. The file is streamed, so very large exports don't fill memory. */
import { HealthData, HealthDay, HealthWorkout, LoggedWorkout } from "../types";

/** How far back to keep data. */
export const KEEP_DAYS = 120;

/* ---------- Zip reading (no library: the browser's DecompressionStream does the inflating) ---------- */

type ZipEntry = { name: string; method: number; compSize: number; offset: number };

const u16 = (v: DataView, o: number) => v.getUint16(o, true);
const u32 = (v: DataView, o: number) => v.getUint32(o, true);
const u64 = (v: DataView, o: number) => Number(v.getBigUint64(o, true));
const bytes = async (blob: Blob, start: number, end: number) => new DataView(await blob.slice(start, end).arrayBuffer());

async function zipEntries(file: Blob): Promise<ZipEntry[]> {
  const tailLen = Math.min(file.size, 65557);
  const tail = await bytes(file, file.size - tailLen, file.size);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("This doesn't look like a zip file.");
  let cdSize = u32(tail, eocd + 12);
  let cdOffset = u32(tail, eocd + 16);
  if (cdOffset === 0xffffffff || cdSize === 0xffffffff) {
    // Zip64: the locator sits just before the end record.
    const loc = eocd - 20;
    if (loc < 0 || u32(tail, loc) !== 0x07064b50) throw new Error("Couldn't read this zip file.");
    const z64 = u64(tail, loc + 8);
    const rec = await bytes(file, z64, z64 + 56);
    if (u32(rec, 0) !== 0x06064b50) throw new Error("Couldn't read this zip file.");
    cdSize = u64(rec, 40);
    cdOffset = u64(rec, 48);
  }
  const cd = await bytes(file, cdOffset, cdOffset + cdSize);
  const out: ZipEntry[] = [];
  const dec = new TextDecoder();
  for (let p = 0; p + 46 <= cd.byteLength && u32(cd, p) === 0x02014b50; ) {
    const method = u16(cd, p + 10);
    let compSize = u32(cd, p + 20);
    const uncomp = u32(cd, p + 24);
    const nameLen = u16(cd, p + 28), extraLen = u16(cd, p + 30), commentLen = u16(cd, p + 32);
    let offset = u32(cd, p + 42);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    // Zip64 sizes live in the extra field, in this order, only for values that overflowed.
    let e = p + 46 + nameLen;
    const eEnd = e + extraLen;
    while (e + 4 <= eEnd) {
      const id = u16(cd, e), len = u16(cd, e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (uncomp === 0xffffffff) q += 8;
        if (compSize === 0xffffffff) { compSize = u64(cd, q); q += 8; }
        if (offset === 0xffffffff) offset = u64(cd, q);
      }
      e += 4 + len;
    }
    out.push({ name, method, compSize, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

/** The main export file. Its name is translated in some languages, so fall back to the largest XML. */
function pickExport(entries: ZipEntry[]): ZipEntry | null {
  const xml = entries.filter((e) => /\.xml$/i.test(e.name) && !/_cda\.xml$/i.test(e.name) && !/__MACOSX/.test(e.name));
  return xml.find((e) => /(^|\/)export\.xml$/i.test(e.name)) ?? xml.sort((a, b) => b.compSize - a.compSize)[0] ?? null;
}

async function entryStream(file: Blob, entry: ZipEntry, onBytes: (n: number) => void): Promise<ReadableStream<Uint8Array>> {
  const head = await bytes(file, entry.offset, entry.offset + 30);
  if (u32(head, 0) !== 0x04034b50) throw new Error("Couldn't read this zip file.");
  const start = entry.offset + 30 + u16(head, 26) + u16(head, 28);
  const raw = counted(file.slice(start, start + entry.compSize).stream(), onBytes);
  if (entry.method === 0) return raw;
  if (entry.method !== 8) throw new Error("This zip uses a compression the browser can't open. Unzip it and pick export.xml instead.");
  return raw.pipeThrough(new DecompressionStream("deflate-raw") as unknown as TransformStream<Uint8Array, Uint8Array>);
}

function counted(stream: ReadableStream<Uint8Array>, onBytes: (n: number) => void) {
  return stream.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(chunk, ctl) { onBytes(chunk.byteLength); ctl.enqueue(chunk); } }));
}

/* ---------- XML scanning ---------- */

/** "2026-12-08 18:02:11 +0800" → "2026-12-08T18:02:11+08:00" */
export function isoOf(d: string): string {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-])(\d{2})(\d{2})$/.exec(d.trim());
  return m ? `${m[1]}T${m[2]}${m[3]}${m[4]}:${m[5]}` : d;
}
const dayOf = (d: string) => d.slice(0, 10);
const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return m ? m[1] : undefined;
};

const TYPE_NAMES: Record<string, string> = {
  TraditionalStrengthTraining: "Strength training",
  FunctionalStrengthTraining: "Functional strength",
  HighIntensityIntervalTraining: "HIIT",
  MixedCardio: "Mixed cardio",
  CoreTraining: "Core training",
  StairClimbing: "Stair climbing",
  CrossTraining: "Cross training",
  MindAndBody: "Mind and body",
};
export function workoutName(hkType: string): string {
  const t = hkType.replace(/^HKWorkoutActivityType/, "");
  return TYPE_NAMES[t] ?? t.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()).replace(/ ([A-Z])/g, (_, c) => ` ${c.toLowerCase()}`);
}

const toKcal = (v: number, unit?: string) => (unit && /kJ/i.test(unit) ? v / 4.184 : v);
const minutesOf = (v: number, unit?: string) => (unit === "s" ? v / 60 : unit === "hr" || unit === "h" ? v * 60 : v);

type Acc = {
  cutoff: string;
  workouts: HealthWorkout[];
  current: HealthWorkout | null;
  rhr: Record<string, number[]>;
  hrv: Record<string, number[]>;
  /** Sleep minutes per night per source; the night is the date you wake up. */
  sleep: Record<string, Record<string, number>>;
  first: string;
  last: string;
};

function handleTag(name: string, tag: string, acc: Acc) {
  if (name === "Record") {
    const type = attr(tag, "type") ?? "";
    const isRhr = type === "HKQuantityTypeIdentifierRestingHeartRate";
    const isHrv = type === "HKQuantityTypeIdentifierHeartRateVariabilitySDNN";
    const isSleep = type === "HKCategoryTypeIdentifierSleepAnalysis";
    if (!isRhr && !isHrv && !isSleep) return;
    const start = attr(tag, "startDate") ?? "";
    if (start < acc.cutoff) return;
    const day = dayOf(start);
    if (isSleep) {
      const value = attr(tag, "value") ?? "";
      if (!/Asleep/.test(value)) return; // in bed / awake don't count
      const end = attr(tag, "endDate") ?? start;
      const mins = (Date.parse(isoOf(end)) - Date.parse(isoOf(start))) / 60000;
      if (!(mins > 0 && mins < 24 * 60)) return;
      const night = dayOf(end);
      const src = attr(tag, "sourceName") ?? "?";
      ((acc.sleep[night] ??= {})[src] = (acc.sleep[night][src] ?? 0) + mins);
      track(acc, night);
      return;
    }
    const v = Number(attr(tag, "value"));
    if (!Number.isFinite(v)) return;
    (isRhr ? acc.rhr : acc.hrv)[day] ??= [];
    (isRhr ? acc.rhr : acc.hrv)[day].push(v);
    track(acc, day);
    return;
  }
  if (name === "Workout") {
    const start = attr(tag, "startDate") ?? "";
    if (start < acc.cutoff) { acc.current = null; return; }
    const kcal = attr(tag, "totalEnergyBurned");
    const w: HealthWorkout = {
      id: `hw_${start.replace(/\D/g, "")}`,
      type: workoutName(attr(tag, "workoutActivityType") ?? "Workout"),
      start: isoOf(start),
      end: isoOf(attr(tag, "endDate") ?? start),
      minutes: Math.round(minutesOf(Number(attr(tag, "duration")) || 0, attr(tag, "durationUnit"))),
      kcal: kcal ? Math.round(toKcal(Number(kcal), attr(tag, "totalEnergyBurnedUnit"))) : undefined,
      source: attr(tag, "sourceName"),
    };
    acc.workouts.push(w);
    acc.current = w;
    track(acc, dayOf(start));
    return;
  }
  if (name === "WorkoutStatistics" && acc.current) {
    const type = attr(tag, "type") ?? "";
    if (type === "HKQuantityTypeIdentifierHeartRate") {
      const avg = Number(attr(tag, "average")), max = Number(attr(tag, "maximum"));
      if (avg > 0) acc.current.avgHr = Math.round(avg);
      if (max > 0) acc.current.maxHr = Math.round(max);
    } else if (type === "HKQuantityTypeIdentifierActiveEnergyBurned") {
      const sum = Number(attr(tag, "sum"));
      if (sum > 0) acc.current.kcal = Math.round(toKcal(sum, attr(tag, "unit")));
    }
  }
}
function track(acc: Acc, day: string) {
  if (!acc.first || day < acc.first) acc.first = day;
  if (!acc.last || day > acc.last) acc.last = day;
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Read an Apple Health export (the zip from "Export All Health Data", or the export.xml inside it).
 * Keeps workouts, resting heart rate, HRV and sleep from the last KEEP_DAYS days.
 */
export async function readHealthExport(
  file: Blob,
  fileName: string,
  onProgress?: (fraction: number) => void,
  now = new Date(),
): Promise<HealthData> {
  let total = file.size;
  let read = 0;
  let lastShown = 0;
  const onBytes = (n: number) => {
    read += n;
    const f = Math.min(1, read / Math.max(1, total));
    if (onProgress && f - lastShown > 0.01) { lastShown = f; onProgress(f); }
  };

  let stream: ReadableStream<Uint8Array>;
  if (/\.zip$/i.test(fileName)) {
    const entry = pickExport(await zipEntries(file));
    if (!entry) throw new Error("No export.xml in this zip. Pick the export.zip from the Health app.");
    total = entry.compSize;
    stream = await entryStream(file, entry, onBytes);
  } else if (/\.xml$/i.test(fileName)) {
    stream = counted(file.stream(), onBytes);
  } else {
    throw new Error("Pick the export.zip from the Health app, or the export.xml inside it.");
  }

  const cutoffDate = new Date(now);
  cutoffDate.setDate(cutoffDate.getDate() - KEEP_DAYS);
  const cutoff = `${cutoffDate.getFullYear()}-${String(cutoffDate.getMonth() + 1).padStart(2, "0")}-${String(cutoffDate.getDate()).padStart(2, "0")}`;
  const acc: Acc = { cutoff, workouts: [], current: null, rhr: {}, hrv: {}, sleep: {}, first: "", last: "" };

  const reader = stream.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).getReader();
  const TAG = /<(Record|Workout|WorkoutStatistics)\s([^>]*)>|<\/Workout>/g;
  let buf = "";
  let sawHealth = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buf += value;
    // Only scan up to the last complete tag; keep the rest for the next chunk.
    const cut = done ? buf.length : buf.lastIndexOf(">") + 1;
    if (cut > 0) {
      const part = buf.slice(0, cut);
      if (!sawHealth && /<HealthData[\s>]/.test(part)) sawHealth = true;
      TAG.lastIndex = 0;
      for (let m = TAG.exec(part); m; m = TAG.exec(part)) {
        if (!m[1]) { acc.current = null; continue; }
        handleTag(m[1], " " + m[2], acc); // leading space so the first attribute matches too
      }
      buf = buf.slice(cut);
    }
    if (done) break;
  }
  if (!sawHealth) throw new Error("This file isn't an Apple Health export.");
  onProgress?.(1);

  const days: Record<string, HealthDay> = {};
  const day = (d: string) => (days[d] ??= {});
  for (const [d, xs] of Object.entries(acc.rhr)) day(d).restingHr = Math.round(avg(xs));
  for (const [d, xs] of Object.entries(acc.hrv)) day(d).hrv = Math.round(avg(xs));
  // Watch and phone can both log the same night; take the source with the most sleep, not the sum.
  for (const [d, bySrc] of Object.entries(acc.sleep)) day(d).sleepMin = Math.round(Math.max(...Object.values(bySrc)));

  const workouts = acc.workouts.sort((a, b) => (a.start < b.start ? 1 : -1));
  return { importedAt: now.toISOString(), fileName, from: acc.first, to: acc.last, workouts, days };
}

/* ---------- Using the data ---------- */

/** The watch workout that overlaps a logged session the most, if any. */
export function matchWatchWorkout(health: HealthData | undefined, w: LoggedWorkout): HealthWorkout | null {
  if (!health) return null;
  const end = Date.parse(w.date);
  const start = end - Math.max(10, w.durationMinutes || 45) * 60000;
  const slack = 30 * 60000;
  let best: HealthWorkout | null = null;
  let bestOverlap = 0;
  for (const h of health.workouts) {
    const hs = Date.parse(h.start), he = Date.parse(h.end);
    const overlap = Math.min(end + slack, he) - Math.max(start - slack, hs);
    if (overlap > bestOverlap) { bestOverlap = overlap; best = h; }
  }
  return best;
}

const shift = (d: string, n: number) => {
  const [y, m, dd] = d.split("-").map(Number);
  const x = new Date(y, m - 1, dd + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : undefined; };

/** Average of a field over the n days ending on `to`. */
export function recentAvg(health: HealthData, field: keyof HealthDay, to: string, n: number): number | undefined {
  const xs: number[] = [];
  for (let i = 0; i < n; i++) { const v = health.days[shift(to, -i)]?.[field]; if (v !== undefined) xs.push(v); }
  return xs.length ? Math.round(avg(xs)) : undefined;
}

export type WatchSignal = { label: string; value: string; note?: string; flag: boolean };

/** Last night's sleep, resting heart rate and HRV against your usual, as of the latest day in the export. */
export function watchReadiness(health: HealthData | undefined): { asOf: string; signals: WatchSignal[]; flagged: number } | null {
  if (!health || !health.to) return null;
  const latest = (f: keyof HealthDay) => {
    for (let i = 0; i < 3; i++) { const d = shift(health.to, -i); const v = health.days[d]?.[f]; if (v !== undefined) return { d, v }; }
    return null;
  };
  const baseline = (f: keyof HealthDay, before: string) => {
    const xs: number[] = [];
    for (let i = 1; i <= 30; i++) { const v = health.days[shift(before, -i)]?.[f]; if (v !== undefined) xs.push(v); }
    return xs.length >= 5 ? median(xs) : undefined;
  };
  const signals: WatchSignal[] = [];
  const sleep = latest("sleepMin");
  if (sleep) {
    const h = Math.floor(sleep.v / 60), m = sleep.v % 60;
    signals.push({ label: "Sleep", value: `${h}h ${String(m).padStart(2, "0")}m`, note: sleep.v < 360 ? "under 6 hours" : undefined, flag: sleep.v < 360 });
  }
  const rhr = latest("restingHr");
  if (rhr) {
    const b = baseline("restingHr", rhr.d);
    const diff = b !== undefined ? rhr.v - b : 0;
    signals.push({ label: "Resting HR", value: `${rhr.v} bpm`, note: b !== undefined ? `${diff >= 0 ? "+" : ""}${diff} vs usual ${b}` : undefined, flag: diff >= 5 });
  }
  const hrv = latest("hrv");
  if (hrv) {
    const b = baseline("hrv", hrv.d);
    const pct = b ? Math.round(((hrv.v - b) / b) * 100) : 0;
    signals.push({ label: "HRV", value: `${hrv.v} ms`, note: b ? `${pct >= 0 ? "+" : ""}${pct}% vs usual ${b}` : undefined, flag: pct <= -15 });
  }
  if (!signals.length) return null;
  return { asOf: health.to, signals, flagged: signals.filter((s) => s.flag).length };
}
