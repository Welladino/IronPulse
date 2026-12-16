/* Test day on the Workout page: the row in "Pick a day", its preview, and the session that runs it.
 * Built from the same pieces as a normal session (WorkoutSplit, list rows, logger, right panel). Styles: ./Workout.css. */
import React, { useState } from "react";
import { Check, ChevronLeft, ChevronRight, ClipboardCheck, Info, Trash2, Video } from "lucide-react";
import type { ExerciseDBItem, TestDayRecord, TestResult, UserProfile } from "../../types";
import { estimated1RM, fromLengthUnit, fromWeightUnit, lengthUnit } from "../../lib/body";
import { isoDate } from "../../lib/plan";
import { uid } from "../../lib/storage";
import {
  demoIdFor,
  testVideoUrl,
  AREA_LABEL, TESTS, TestArea, TestDef, compare, formatResult, hasResult, mmss, parseTime,
} from "../../lib/testDay";
import { Button, IconButton, Select, Tag, Term, cx, useToast } from "../ui";
import { DemoFrames, ToolSheet, WorkoutSplit } from "./panels";
import { useIsPhone } from "../../lib/useIsPhone";

const AREAS: TestArea[] = ["movement", "strength", "fitness", "body"];

/** The row in the day list. */
export function TestDayRow({ profile, pressed, baseline, replaces, week, onPick }: { profile: UserProfile; pressed: boolean; baseline: boolean; /** Set when looking at another week from the calendar. */ week?: number; /** The session it takes the place of this week, e.g. "D1 · Lower". */ replaces?: string; onPick: () => void }) {
  const active = week ? null : profile.activeTest;
  const done = active ? Object.values(active.results).filter(hasResult).length : 0;
  return (
    <button type="button" className="ip-wk-day" aria-pressed={pressed ? "true" : "false"} onClick={onPick}>
      <span className="ip-wk-day-k is-test">T</span>
      <span style={{ minWidth: 0 }}>
        <span className="ip-wk-when">{active ? "In progress" : week ? `Week ${week}` : "This week"}</span>
        <b>{baseline && !week ? "Test day · your baseline" : "Test day"}</b>
        <span className="ip-wk-meta">{active ? `${done} of ${TESTS.length} tests done` : `${TESTS.filter((t) => t.area === "movement").length} movement checks · 3 lifts · 4 fitness tests · weigh-in · ~45 min`}</span>
        <span className="ip-wk-tags"><span>{replaces ? `Instead of ${replaces} ${week ? "that" : "this"} week` : "Replaces one session"}</span></span>
      </span>
      <span className="ip-wk-day-side"><Tag tone="volt">{baseline && !week ? "Start here" : "Test week"}</Tag></span>
    </button>
  );
}

/** Right panel in "Pick a day" when the test day is picked. */
export function TestPreviewPanel({ profile, week, baseline }: { profile: UserProfile; week: number; baseline: boolean }) {
  const last = (profile.testDays ?? []).at(-1);
  const lu = lengthUnit(profile.unit);
  return (
    <div className="ip-wk-fade ip-wk-pv">
      <div className="ip-wk-vhead ip-wk-phead">
        <div className="ip-wk-phead-top">
          <div>
            <span className="ip-label">Day preview · week {week}</span>
            <h2>{baseline ? "Your first test day" : `Test day · week ${week}`}</h2>
          </div>
        </div>
        <p className="ip-wk-note-s">
          {baseline
            ? <>This is your baseline. Each later <Term id="test-day">test day</Term> is compared with it. Skip anything you can't do safely.</>
            : "Same tests as last time, done the same way. Skip anything you can't do safely."}
        </p>
      </div>
      {AREAS.map((area) => {
        const tests = TESTS.filter((t) => t.area === area);
        return (
          <section key={area} className="ip-wk-sec">
            <div className="ip-wk-sec-h"><h3>{AREA_LABEL[area]}</h3><span>{last ? "last time" : `${tests.length} tests`}</span></div>
            <div className="ip-wk-plan">
              {tests.map((t) => (
                <div key={t.id} className="ip-wk-prow ip-wk-trow">
                  <span className="ip-wk-pn">{TESTS.indexOf(t) + 1}</span>
                  <span className="ip-wk-pmain"><b>{t.name}</b><span className="ip-wk-meta">{t.what}</span></span>
                  {last && <span className="ip-wk-meta">{formatResult(t, last.results[t.id], profile.unit, lu)}</span>}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** The test day itself. */
export function TestDaySession({
  profile,
  onUpdateProfile,
  onDays,
  exerciseMap,
}: {
  profile: UserProfile;
  onUpdateProfile: (fn: (p: UserProfile) => UserProfile) => void;
  onDays: () => void;
  /** For the demo photos of tests that match a library exercise. */
  exerciseMap?: Map<string, ExerciseDBItem>;
}) {
  const phone = useIsPhone();
  const toast = useToast();
  const active = profile.activeTest!;
  const [idx, setIdx] = useState(() => Math.max(0, TESTS.findIndex((t) => !hasResult(active.results[t.id]))));
  const [logOpen, setLogOpen] = useState(false);
  const [sheet, setSheet] = useState<"finish" | "discard" | null>(null);
  const [howOpen, setHowOpen] = useState(false);
  const def = TESTS[idx];
  const u = profile.unit;
  const lu = lengthUnit(u);
  const records = profile.testDays ?? [];
  const base = records[0];
  const last = records.at(-1);
  const doneCount = TESTS.filter((t) => hasResult(active.results[t.id])).length;
  const variant = active.results[def.id]?.variant ?? def.variants?.[0];
  const demoId = demoIdFor(def, variant);
  const demo = demoId ? exerciseMap?.get(demoId) : undefined;

  const setResult = (id: string, patch: Partial<TestResult>) =>
    onUpdateProfile((p) => p.activeTest ? { ...p, activeTest: { ...p.activeTest, results: { ...p.activeTest.results, [id]: { ...p.activeTest.results[id], ...patch } } } } : p);
  const open = (i: number) => { setIdx(i); setLogOpen(true); };
  const go = (i: number) => setIdx(Math.max(0, Math.min(TESTS.length - 1, i)));

  const finish = () => {
    const results = Object.fromEntries(Object.entries(active.results).filter(([, r]) => hasResult(r)));
    const today = isoDate(new Date());
    const record: TestDayRecord = { id: uid("test"), date: today, week: active.week, results };
    const w = results.weighin;
    onUpdateProfile((p) => {
      const body = p.body ?? { entries: [] };
      // The weigh-in also goes on the profile's body check, merged into today's entry if there is one.
      let entries = body.entries;
      if (w && (w.weight || w.value)) {
        const same = body.entries.find((e) => e.date === today);
        const entry = { ...(same ?? { id: uid("body"), date: today }) };
        if (w.weight) entry.weightKg = fromWeightUnit(w.weight, p.unit);
        if (w.value) entry.waistCm = fromLengthUnit(w.value, p.unit);
        entries = [...body.entries.filter((e) => e.date !== today), entry];
      }
      return { ...p, activeTest: null, testDays: [...(p.testDays ?? []), record], body: entries === body.entries ? p.body : { ...body, entries } };
    });
    toast({ title: records.length ? "Test day saved" : "Baseline saved", body: "See how it compares on the Progress page." });
    onDays();
  };
  const discard = () => { onUpdateProfile((p) => ({ ...p, activeTest: null })); onDays(); };

  const list = (
    <>
      {AREAS.map((area) => (
        <React.Fragment key={area}>
          <span className="ip-label ip-wk-flow-label">{AREA_LABEL[area]}</span>
          {TESTS.filter((t) => t.area === area).map((t) => {
            const i = TESTS.indexOf(t);
            const r = active.results[t.id];
            const done = hasResult(r);
            return (
              <button key={t.id} type="button" className={cx("ip-wk-ex", "ip-wk-test", done && "is-done")} aria-current={i === idx ? "true" : undefined} onClick={() => open(i)}>
                <span className="ip-wk-day-k">{i + 1}</span>
                <span style={{ minWidth: 0 }}>
                  <b>{t.name}</b>
                  <span className="ip-wk-meta">{done ? formatResult(t, r, u, lu) : t.what}</span>
                </span>
                <span className="ip-wk-prog">{done ? <Check aria-label="Done" /> : "–"}</span>
                <ChevronRight aria-hidden />
              </button>
            );
          })}
        </React.Fragment>
      ))}
    </>
  );

  const r = active.results[def.id] ?? {};
  const vsBase = base ? compare(def, base.results[def.id], r) : null;
  const log = (
    <>
      <div className="ip-wk-lognav">
        <Button size="sm" variant="ghost" icon={ChevronLeft} onClick={() => setLogOpen(false)}>All tests</Button>
        <span className="ip-wk-grow" />
        <span className="ip-wk-pos">{idx + 1} / {TESTS.length}</span>
        <IconButton size="sm" icon={ChevronLeft} label="Previous test" onClick={() => go(idx - 1)} disabled={idx === 0} />
        <IconButton size="sm" icon={ChevronRight} label="Next test" onClick={() => go(idx + 1)} disabled={idx >= TESTS.length - 1} />
      </div>
      <div className="ip-wk-title">
        <h2>{def.name}</h2>
        <span className="ip-wk-meta">{def.what}{last ? ` · last time ${formatResult(def, last.results[def.id], u, lu)}` : ""}</span>
      </div>
      {def.passIf && <div className="ip-wk-note">Pass if: {def.passIf}.</div>}
      <TestInputs def={def} r={r} unit={u} lengthUnit={lu} onChange={(patch) => setResult(def.id, patch)} />
      {def.kind === "strength" && estimated1RM(r.weight, r.reps) && (
        <div className="ip-wk-note"><Term id="e1rm">Estimated 1RM</Term>: <b>{Math.round(estimated1RM(r.weight, r.reps)!)} {u}</b>{r.reps && r.reps > 10 ? " · less reliable above 10 reps" : ""}</div>
      )}
      {vsBase?.change && vsBase.before !== null && (
        <p className="ip-wk-note-s">Against your baseline: <b>{vsBase.change === "better" ? "better" : vsBase.change === "same" ? "the same" : "not as good yet"}</b>.</p>
      )}
      {vsBase?.otherVersion && <p className="ip-wk-note-s">A different version from your baseline, so it isn't compared.</p>}
      <p className="ip-wk-note-s">Can't do this one safely? {def.variants ? "Pick another version above, or skip it." : "Skip it: it's left out of the comparison."}</p>
      <div className="ip-wk-row">
        {hasResult(r) && <Button size="sm" variant="ghost" onClick={() => setResult(def.id, { value: undefined, left: undefined, right: undefined, pass: undefined, passLeft: undefined, passRight: undefined, weight: undefined, reps: undefined })}>Clear</Button>}
      </div>
      {idx < TESTS.length - 1 ? (
        <Button iconRight={ChevronRight} onClick={() => go(idx + 1)} block>{hasResult(r) ? "Next" : "Skip"}: {TESTS[idx + 1].name}</Button>
      ) : (
        <Button variant="primary" icon={ClipboardCheck} onClick={() => setSheet("finish")} block>Finish test day</Button>
      )}
    </>
  );

  const right = (
    <>
      <div className="ip-wk-vhead">
        <div>
          <span className="ip-label">How to test · {idx + 1} of {TESTS.length}</span>
          <h2>{variant && variant !== def.name ? variant : def.name}</h2>
        </div>
        <a className="ip-btn ip-btn-sm ip-btn-ghost" href={testVideoUrl(def, variant)} target="_blank" rel="noopener noreferrer">
          <Video className="ip-icon ip-icon-sm" aria-hidden />
          Video
        </a>
      </div>
      {demo && <div className="ip-wk-demo"><DemoFrames exercise={demo} name={variant ?? def.name} /></div>}
      <section className="ip-wk-sec">
        <h3>How to do it</h3>
        <ol className="ip-wk-steps">{def.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </section>
      {def.passIf && (
        <section className="ip-wk-sec">
          <h3>What counts as a pass</h3>
          <p className="ip-wk-note-s">{def.passIf}.</p>
        </section>
      )}
      {records.length > 0 && (
        <section className="ip-wk-sec">
          <h3>Earlier results</h3>
          <div className="ip-wk-plan">
            {records.slice(-4).map((rec) => (
              <div key={rec.id} className="ip-wk-prow ip-wk-trow">
                <span className="ip-wk-pn">W{rec.week}</span>
                <span className="ip-wk-pmain"><b>{formatResult(def, rec.results[def.id], u, lu)}</b><span className="ip-wk-meta">{new Date(`${rec.date}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span></span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );

  return (
    <WorkoutSplit
      head={
        <>
          <span className="ip-label">Test day · Week {active.week}{base ? "" : " · baseline"}</span>
          <div className="ip-wk-titlerow">
            <h1>Test day</h1>
            {phone && <Button size="sm" icon={Info} onClick={() => setHowOpen(true)}>How to</Button>}
          </div>
          <div className="ip-wk-live">
            <div><span className="ip-label">Done</span><b>{doneCount}/{TESTS.length}</b></div>
            {AREAS.slice(0, 2).map((a) => {
              const ts = TESTS.filter((t) => t.area === a);
              return <div key={a}><span className="ip-label">{AREA_LABEL[a]}</span><b>{ts.filter((t) => hasResult(active.results[t.id])).length}/{ts.length}</b></div>;
            })}
          </div>
        </>
      }
      list={list}
      log={log}
      logOpen={logOpen}
      phoneLogFirst
      phoneListLabel="All tests"
      sheet={
        <ToolSheet open={sheet !== null} title={sheet === "discard" ? "Discard this test day?" : "Finish the test day?"} onClose={() => setSheet(null)}>
          {sheet === "discard" ? (
            <>
              <p>The results you entered today will be lost.</p>
              <div className="ip-wk-row">
                <Button variant="danger" icon={Trash2} onClick={discard}>Discard</Button>
                <Button variant="ghost" onClick={() => setSheet(null)}>Keep going</Button>
              </div>
            </>
          ) : (
            <>
              <p>{doneCount} of {TESTS.length} tests done. Tests you skipped are left out of the comparison.</p>
              <div className="ip-wk-row">
                <Button variant="primary" icon={ClipboardCheck} onClick={finish} disabled={doneCount === 0}>Save results</Button>
                <Button variant="ghost" onClick={() => setSheet(null)}>Keep going</Button>
              </div>
            </>
          )}
        </ToolSheet>
      }
      bar={
        <>
          <button type="button" className="ip-wk-tool" onClick={onDays}><ChevronLeft aria-hidden /><span className="ip-wk-tool-label">Days</span></button>
          <Button variant="danger-ghost" icon={Trash2} onClick={() => setSheet((s) => (s === "discard" ? null : "discard"))} aria-pressed={sheet === "discard" ? "true" : "false"}>Discard</Button>
          <span className="ip-wk-grow" />
          <Button variant="primary" icon={ClipboardCheck} onClick={() => setSheet((s) => (s === "finish" ? null : "finish"))} aria-pressed={sheet === "finish" ? "true" : "false"}>Finish</Button>
        </>
      }
      right={right}
      rightKey={def.id}
      phoneSheetOpen={howOpen}
      onPhoneSheetClose={() => setHowOpen(false)}
    />
  );
}

/** Inputs for one test, by kind, with a version picker when the test has other versions. */
export function TestInputs(props: { def: TestDef; r: TestResult; unit: string; lengthUnit: string; onChange: (patch: Partial<TestResult>) => void }) {
  const { def, r, onChange } = props;
  return (
    <>
      {def.variants && (
        <Select<string>
          block
          label="Version"
          value={r.variant ?? def.variants[0]}
          options={def.variants.map((v) => ({ value: v, label: v }))}
          onChange={(v) => onChange({ variant: v === def.variants![0] ? undefined : v })}
        />
      )}
      <Inputs {...props} />
    </>
  );
}

function Inputs({ def, r, unit, lengthUnit: lu, onChange }: { def: TestDef; r: TestResult; unit: string; lengthUnit: string; onChange: (patch: Partial<TestResult>) => void }) {
  const n = (s: string) => { const v = Number(s.replace(",", ".")); return s.trim() === "" || !Number.isFinite(v) ? undefined : v; };
  switch (def.kind) {
    case "sided-cm":
      return (
        <div className="ip-wk-tgrid">
          <NumField label={`Left (${lu})`} value={r.left} onChange={(s) => onChange({ left: n(s) })} />
          <NumField label={`Right (${lu})`} value={r.right} onChange={(s) => onChange({ right: n(s) })} />
        </div>
      );
    case "sided-pass":
      return (
        <div className="ip-wk-tgrid">
          <PassField label="Left" value={r.passLeft} onChange={(v) => onChange({ passLeft: v })} />
          <PassField label="Right" value={r.passRight} onChange={(v) => onChange({ passRight: v })} />
        </div>
      );
    case "pass":
      return <PassField label="Result" value={r.pass} onChange={(v) => onChange({ pass: v })} />;
    case "reps":
      return <div className="ip-wk-tgrid"><NumField label="Reps" value={r.value} onChange={(s) => onChange({ value: n(s) })} /></div>;
    case "seconds":
      return <div className="ip-wk-tgrid"><NumField label="Seconds" value={r.value} onChange={(s) => onChange({ value: n(s) })} /></div>;
    case "time":
      return <div className="ip-wk-tgrid"><TimeField value={r.value} onChange={(v) => onChange({ value: v })} /></div>;
    case "strength":
      return (
        <div className="ip-wk-tgrid">
          <NumField label={`Weight (${unit})`} value={r.weight} onChange={(s) => onChange({ weight: n(s) })} />
          <NumField label="Reps" value={r.reps} onChange={(s) => onChange({ reps: n(s) })} />
        </div>
      );
    case "weighin":
      return (
        <div className="ip-wk-tgrid">
          <NumField label={`Weight (${unit})`} value={r.weight} onChange={(s) => onChange({ weight: n(s) })} />
          <NumField label={`Waist (${lu})`} value={r.value} onChange={(s) => onChange({ value: n(s) })} />
        </div>
      );
  }
}

function NumField({ label, value, onChange }: { label: string; value?: number; onChange: (s: string) => void }) {
  return (
    <label className="ip-wk-tfield">
      <span>{label}</span>
      <input type="number" inputMode="decimal" min={0} step="0.5" value={value ?? ""} placeholder="–" onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function TimeField({ value, onChange }: { value?: number; onChange: (v?: number) => void }) {
  const [text, setText] = useState(value ? mmss(value) : "");
  return (
    <label className="ip-wk-tfield">
      <span>Time (min:sec)</span>
      <input type="text" inputMode="numeric" value={text} placeholder="e.g. 4:05" onChange={(e) => { setText(e.target.value); onChange(parseTime(e.target.value)); }} />
    </label>
  );
}

function PassField({ label, value, onChange }: { label: string; value?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="ip-wk-tfield">
      <span>{label}</span>
      <div className="ip-seg ip-seg-block" role="group" aria-label={label}>
        <button type="button" aria-pressed={value === true ? "true" : "false"} onClick={() => onChange(true)}>OK</button>
        <button type="button" aria-pressed={value === false ? "true" : "false"} onClick={() => onChange(false)}>Limited</button>
      </div>
    </div>
  );
}
