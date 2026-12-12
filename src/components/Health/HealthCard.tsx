/* Apple Watch data on the Progress page: import the Health export, see recovery trends and watch workouts.
 * Styles: ./Health.css, loaded through src/styles/ui.css. */
import { useRef, useState } from "react";
import { Activity, HeartPulse, Moon, Trash2, Upload, Watch } from "lucide-react";
import { LoggedWorkout, UserProfile } from "../../types";
import { KEEP_DAYS, matchWatchWorkout, readHealthExport, recentAvg, watchReadiness } from "../../lib/health";
import { Button, IconButton, Tag, TermText, useToast } from "../ui";
import { useIsPhone } from "../../lib/useIsPhone";

const fmtSleep = (m?: number) => (m === undefined ? "—" : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`);
const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const fmtWhen = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** "+3 vs 30-day" style comparison, or nothing when there isn't enough data. */
function vs(now?: number, usual?: number, unit = "") {
  if (now === undefined || usual === undefined) return undefined;
  const d = now - usual;
  return `${d >= 0 ? "+" : ""}${d}${unit} vs 30-day ${usual}${unit}`;
}

export function HealthCard({ profile, onUpdateProfile }: { profile: UserProfile; onUpdateProfile: (fn: (p: UserProfile) => UserProfile) => void }) {
  const phone = useIsPhone();
  const health = profile.health;
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = () => input.current?.click();
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(0);
    try {
      const data = await readHealthExport(file, file.name, (f) => setBusy(f));
      if (!data.workouts.length && !Object.keys(data.days).length) throw new Error(`No workouts, sleep or heart data from the last ${KEEP_DAYS} days in this export.`);
      onUpdateProfile((p) => ({ ...p, health: data }));
      toast({ title: "Apple Health imported", body: `${data.workouts.length} workouts · ${Object.keys(data.days).length} days of recovery data`, tone: "success" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that file.");
    } finally {
      setBusy(null);
      if (input.current) input.current.value = "";
    }
  };
  const remove = () => {
    const before = profile.health;
    onUpdateProfile((p) => ({ ...p, health: undefined }));
    toast({ title: "Apple Watch data removed", action: { label: "Undo", onClick: () => onUpdateProfile((p) => ({ ...p, health: before })) } });
  };

  const fileInput = (
    <input name="health-export" ref={input} type="file" accept=".zip,.xml,application/zip,text/xml" hidden onChange={(e) => onFile(e.target.files?.[0])} />
  );

  if (!health) {
    return (
      <section className="ip-hl" aria-labelledby="ip-hl-t">
        {fileInput}
        <div className="ip-hl-h"><Watch aria-hidden /><h2 id="ip-hl-t">Apple Watch</h2><span>Not connected</span></div>
        <div className="ip-hl-empty">
          <p>Bring in your workouts, sleep, resting heart rate and HRV. IronPulse uses them to show heart rate for each session and to warn you on the Workout page when you're under-recovered.</p>
          <ol className="ip-hl-steps">
            <li><span>On your iPhone, open the <b>Health</b> app and tap your picture, top right.</span></li>
            <li><span>Tap <b>Export All Health Data</b>, then <b>Export</b>. It can take a few minutes.</span></li>
            <li><span>Save <b>export.zip</b> to Files or AirDrop it to this computer, then pick it below.</span></li>
          </ol>
          <p className="ip-hl-fine">The file is read on this device and never uploaded. Only the last {KEEP_DAYS} days of workouts, sleep, resting heart rate and HRV are kept.</p>
          <Status busy={busy} error={error} />
          <div><Button variant="primary" icon={Upload} disabled={busy !== null} onClick={pick}>{busy !== null ? "Reading…" : "Import Health export"}</Button></div>
        </div>
      </section>
    );
  }

  const to = health.to;
  const sleep7 = recentAvg(health, "sleepMin", to, 7);
  const rhr7 = recentAvg(health, "restingHr", to, 7), rhr30 = recentAvg(health, "restingHr", to, 30);
  const hrv7 = recentAvg(health, "hrv", to, 7), hrv30 = recentAvg(health, "hrv", to, 30);
  const sleep30 = recentAvg(health, "sleepMin", to, 30);
  const ready = watchReadiness(health);
  const ageDays = Math.floor((Date.now() - new Date(`${to}T12:00:00`).getTime()) / 86400000);
  const matched = new Map<string, LoggedWorkout>();
  profile.workoutHistory.forEach((w) => { const m = matchWatchWorkout(health, w); if (m && !matched.has(m.id)) matched.set(m.id, w); });
  const last30 = health.workouts.filter((w) => (Date.now() - Date.parse(w.start)) / 86400000 <= 30);

  return (
    <section className="ip-hl" aria-labelledby="ip-hl-t">
      {fileInput}
      <div className="ip-hl-h">
        <Watch aria-hidden />
        <h2 id="ip-hl-t">Apple Watch</h2>
        <span>Up to {fmtDay(to)}{ageDays > 1 ? ` · ${ageDays} days old` : ""}</span>
        <span className="ip-hl-grow" />
        {phone
          ? <IconButton size="sm" variant="primary" icon={Upload} label={busy !== null ? "Reading…" : "Import a new export"} disabled={busy !== null} onClick={pick} />
          : <Button size="sm" variant="primary" icon={Upload} disabled={busy !== null} onClick={pick}>{busy !== null ? "Reading…" : "Import new"}</Button>}
        <IconButton size="sm" variant="danger-ghost" icon={Trash2} label="Remove Apple Watch data" onClick={remove} />
      </div>
      <Status busy={busy} error={error} />
      {ageDays > 2 && <p className="ip-hl-stale">This export is {ageDays} days old, so the Workout page's readiness uses old numbers. Import a fresh one for today's.</p>}

      <div className="ip-hl-stats">
        <Stat icon={Moon} label="Sleep · 7-day avg" value={fmtSleep(sleep7)} note={sleep7 !== undefined && sleep30 !== undefined ? `${sleep7 - sleep30 >= 0 ? "+" : "−"}${fmtSleep(Math.abs(sleep7 - sleep30))} vs 30-day` : undefined} />
        <Stat icon={HeartPulse} label="Resting HR · 7-day avg" value={rhr7 !== undefined ? `${rhr7} bpm` : "—"} note={vs(rhr7, rhr30)} />
        <Stat icon={Activity} label="HRV · 7-day avg" value={hrv7 !== undefined ? `${hrv7} ms` : "—"} note={vs(hrv7, hrv30, " ms")} />
        <Stat icon={Watch} label="Watch workouts · 30 days" value={String(last30.length)} note={`${matched.size} matched to IronPulse sessions`} />
      </div>

      {ready && (
        <div className={`ip-hl-ready ${ready.flagged ? "is-warn" : "is-ok"}`}>
          <b>{ready.flagged ? `${ready.flagged} sign${ready.flagged > 1 ? "s" : ""} of low recovery on ${fmtDay(ready.asOf)}` : `Recovered on ${fmtDay(ready.asOf)}`}</b>
          <span>{ready.signals.map((s) => `${s.label} ${s.value}${s.note ? ` (${s.note})` : ""}`).join(" · ")}</span>
        </div>
      )}

      {health.workouts.length > 0 && (
        <div className="ip-hl-list" role="list" aria-label="Recent watch workouts">
          {health.workouts.slice(0, 8).map((w) => {
            const m = matched.get(w.id);
            return (
              <div key={w.id} role="listitem" className="ip-hl-row">
                <span className="ip-hl-when"><b>{fmtWhen(w.start)}</b>{fmtTime(w.start)}</span>
                <span className="ip-hl-main"><b>{w.type}</b><span>{w.minutes} min{w.kcal ? ` · ${w.kcal} kcal` : ""}</span></span>
                <span className="ip-hl-hr">{w.avgHr ? <><b>{w.avgHr}</b> avg · {w.maxHr ?? "—"} max bpm</> : <span className="ip-hl-fine">No heart rate</span>}</span>
                {m ? <Tag size="sm" tone="volt">{m.dayName.replace(/^day\s*\d+\s*[:·\-–]\s*/i, "")}</Tag> : <span />}
              </div>
            );
          })}
        </div>
      )}
      <p className="ip-hl-fine">From {health.fileName}, imported {fmtWhen(health.importedAt)}. Read on this device; nothing was uploaded.</p>
    </section>
  );
}

function Status({ busy, error }: { busy: number | null; error: string | null }) {
  if (busy !== null) {
    return (
      <div className="ip-hl-prog" role="progressbar" aria-label="Reading the export" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(busy * 100)}>
        <i style={{ width: `${Math.max(3, busy * 100)}%` }} />
        <span>Reading your export… {Math.round(busy * 100)}%. Big exports take a minute; keep this tab open.</span>
      </div>
    );
  }
  return error ? <p className="ip-hl-err" role="alert">{error}</p> : null;
}

function Stat({ icon: Icon, label, value, note }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; note?: string }) {
  return (
    <div className="ip-hl-stat">
      <span><Icon className="ip-hl-ic" /><span className="ip-hl-stat-t"><TermText text={label} /></span></span>
      <b>{value}</b>
      {note && <small>{note}</small>}
    </div>
  );
}

