/* Test days in a session: a test movement records one result instead of sets.
 * TestLogger replaces the set list for a test; TestInputs is also used by the Profile's movement check. Styles: ./Workout.css. */
import { useState } from "react";
import type { TestResult, UserProfile } from "../../types";
import { estimated1RM, lengthUnit } from "../../training/body";
import { compare, hasResult, mmss, parseTime, testById, type TestDef } from "../../planning/testDays";
import { Select, Term } from "../../components/ui";

/** The logger for one test on a test day: the result, pass rules, estimated 1RM and how it compares with the first test day. */
export function TestLogger({ profile, testId, result, onChange }: { profile: UserProfile; testId: string; result?: TestResult; onChange: (patch: Partial<TestResult>) => void }) {
  const def = testById.get(testId);
  if (!def) return null;
  const r = result ?? {};
  const u = profile.unit;
  const base = (profile.testDays ?? []).find((rec) => hasResult(rec.results[def.id]));
  const vsBase = base ? compare(def, base.results[def.id], r) : null;
  const e1rm = def.kind === "strength" ? estimated1RM(r.weight, r.reps) : null;
  return (
    <div className="ip-wk-test">
      <p className="ip-wk-note-s">{def.what}. Record one result; it's saved when you finish the session.</p>
      <TestInputs def={def} r={r} unit={u} lengthUnit={lengthUnit(u)} onChange={onChange} />
      {def.passIf && <div className="ip-wk-note">Pass if: {def.passIf}.</div>}
      {e1rm && <div className="ip-wk-note"><Term id="e1rm">Estimated 1RM</Term>: <b>{Math.round(e1rm)} {u}</b>{r.reps && r.reps > 10 ? " · less reliable above 10 reps" : ""}</div>}
      {vsBase?.change && vsBase.before !== null && (
        <p className="ip-wk-note-s">Against your first time: <b>{vsBase.change === "better" ? "better" : vsBase.change === "same" ? "the same" : "not as good yet"}</b>.</p>
      )}
      {vsBase?.otherVersion && <p className="ip-wk-note-s">A different version from your first time, so it isn't compared.</p>}
      <p className="ip-wk-note-s">Can't do this one safely? {def.variants ? "Pick another version, or skip it." : "Skip it: it's left out of the comparison."}</p>
    </div>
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
