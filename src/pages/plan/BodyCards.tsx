/* Profile step, cards 4 and 5: body and build, and the movement checks. Both are measured here, not on test days. */
import React, { useState } from "react";
import { ChevronLeft, ChevronRight, PersonStanding, Ruler } from "lucide-react";
import type { BodyEntry, BodyProfile, BodySex, Lever, TestResult, UserProfile } from "../../types";
import { getPhaseForWeek, uid } from "../../data/storage";
import { isoDate, nextMonday, weekStartDate } from "../../planning/weeks";
import {
  LEVER_OPTIONS, bodyFatNavy, bodyNumbers, buildNotes, fromLengthUnit, fromWeightUnit, latestBody, lengthUnit,
  round1, toLengthUnit, toWeightUnit, waistToHeight, whtrLabel,
} from "../../training/body";
import { MOVEMENT_TESTS, testVideoUrl, formatResult, hasResult, isLimited, latestMovement } from "../../planning/testDays";
import { TestInputs } from "../workout/testDay";
import { cx } from "../../components/ui/utils";
import { Button, Modal, SegmentedControl, StatTile, Tag, Term, TextField, Tip } from "../../components/ui";
import { PlanCard } from "./parts";

type Update = (fn: (p: UserProfile) => UserProfile, affectsRoutine?: boolean) => void;

const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** Card 4: the latest measurements and what they mean, with a pop-up to update them. */
export function BodyCard({ profile, onUpdate }: { profile: UserProfile; onUpdate: Update }) {
  const [open, setOpen] = useState(false);
  const body = profile.body;
  const n = bodyNumbers(body);
  const notes = buildNotes(body);
  const u = profile.unit;
  const has = !!n.entry || !!body?.heightCm;

  return (
    <>
      <PlanCard
        icon={Ruler} title="Body and build"
        sub={n.entry ? `Optional · measured ${shortDate(n.entry.date)} · helps pick exercises` : "Optional · a tape measure and scales, about 5 minutes"}
        aside={<Button size="sm" variant="primary" icon={Ruler} onClick={() => setOpen(true)}>{has ? "Update" : "Add"}</Button>}
      >
        {has ? (
          <>
            <div className="ip-tiles">
              <StatTile label="Weight" value={n.entry?.weightKg ? round1(toWeightUnit(n.entry.weightKg, u)) : "–"} unit={n.entry?.weightKg ? u : undefined} />
              <StatTile label={<Term id="whtr">Waist ÷ height</Term>} value={n.whtr ? n.whtr.toFixed(2) : "–"} note={n.whtr ? whtrLabel(n.whtr) : "Needs waist and height"} />
              <StatTile label={<Term id="body-fat">Body fat</Term>} value={n.bodyFat ? `~${Math.round(n.bodyFat)}` : "–"} unit={n.bodyFat ? "%" : undefined} note={n.bodyFat ? "Tape estimate" : "Needs neck too"} />
              <StatTile label={<Term id="ffmi">FFMI</Term>} value={n.ffmi ? n.ffmi.toFixed(1) : "–"} note={n.leanKg ? `Lean mass ${round1(toWeightUnit(n.leanKg, u))} ${u}` : undefined} />
            </div>
            {notes.length > 0 && <div className="ip-pl-body-uses">{notes.map((t) => <Tag key={t}>{t}</Tag>)}</div>}
          </>
        ) : (
          <div className="ip-pl-empty-row">Add your height, weight and waist to see your waist-to-height ratio and a body-fat estimate. Your build helps the AI pick squat and deadlift variations that suit you.</div>
        )}
      </PlanCard>
      <BodyModal open={open} onClose={() => setOpen(false)} profile={profile} onUpdate={onUpdate} />
    </>
  );
}

type Tab = "measure" | "build" | "appetite";
const num = (s: string) => { const v = Number(s.replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : undefined; };
const show = (v?: number) => (v === undefined ? "" : String(round1(v)));

function BodyModal({ open, onClose, profile, onUpdate }: { open: boolean; onClose: () => void; profile: UserProfile; onUpdate: Update }) {
  const u = profile.unit;
  const lu = lengthUnit(u);
  const [tab, setTab] = useState<Tab>("measure");
  const [draft, setDraft] = useState(() => fromProfile(profile));
  const [wasOpen, setWasOpen] = useState(open);
  // Start from what's saved each time it opens.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setDraft(fromProfile(profile)); setTab("measure"); }
  }
  const set = (k: keyof typeof draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const heightCm = num(draft.height) !== undefined ? fromLengthUnit(num(draft.height)!, u) : undefined;
  const waistCm = num(draft.waist) !== undefined ? fromLengthUnit(num(draft.waist)!, u) : undefined;
  const neckCm = num(draft.neck) !== undefined ? fromLengthUnit(num(draft.neck)!, u) : undefined;
  const hipCm = num(draft.hip) !== undefined ? fromLengthUnit(num(draft.hip)!, u) : undefined;
  const weightKg = num(draft.weight) !== undefined ? fromWeightUnit(num(draft.weight)!, u) : undefined;
  const whtr = waistToHeight(waistCm, heightCm);
  const bf = bodyFatNavy(draft.sex || undefined, heightCm, waistCm, neckCm, hipCm);
  const lean = bf !== null && weightKg ? weightKg * (1 - bf / 100) : null;
  const ffmi = lean !== null && heightCm ? lean / (heightCm / 100) ** 2 : null;

  const save = () => {
    onUpdate((p) => {
      const prev: BodyProfile = p.body ?? { entries: [] };
      const today = isoDate(new Date());
      const entry: BodyEntry = { id: uid("body"), date: today, weightKg, waistCm, neckCm, hipCm };
      const changed = (["weightKg", "waistCm", "neckCm", "hipCm"] as const).some((k) => {
        const before = latestBody(prev)?.[k];
        return entry[k] !== undefined && (before === undefined || Math.abs(before - entry[k]!) > 0.05);
      });
      // One entry a day: a second save the same day replaces it.
      const entries = changed ? [...prev.entries.filter((e) => e.date !== today), entry] : prev.entries;
      return {
        ...p,
        body: {
          ...prev,
          heightCm,
          sex: draft.sex || undefined,
          entries,
          build: { thighs: draft.thighs || undefined, arms: draft.arms || undefined, torso: draft.torso || undefined },
          appetite: { gain: draft.gain || undefined, hunger: draft.hunger || undefined },
        },
      };
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Profile · Body and build"
      title="Update your body check"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></>}
    >
      <div className="ip-pl-modal-tabs">
        <SegmentedControl<Tab> block label="Part" value={tab} onChange={setTab} options={[{ value: "measure", label: "Measurements" }, { value: "build", label: "Build" }, { value: "appetite", label: "Appetite" }]} />
      </div>

      {tab === "measure" && (
        <>
          <div className="ip-pl-modal-grid">
            <TextField numeric label={`Weight (${u})`} tip="In the morning, after the toilet and before eating or drinking. Use the same scales each time." value={draft.weight} onChange={set("weight")} />
            <TextField numeric label={`Height (${lu})`} tip="Barefoot, heels and back against a wall. You only need to enter it once." value={draft.height} onChange={set("height")} />
            <TextField numeric label={`Waist (${lu})`} tip="Around your belly button, standing relaxed. Measure after breathing out normally, without pulling your stomach in." value={draft.waist} onChange={set("waist")} />
            <TextField numeric label={`Neck (${lu})`} tip="Around the narrowest part of your neck, with the tape sloping slightly down at the front. Don't press it into the skin." value={draft.neck} onChange={set("neck")} />
          </div>
          <div className="ip-pl-field">
            <span className="ip-select-label">Body-fat formula<Tip help below label="About the body-fat formula">The US Navy formula is different for men and women. The female version also uses your hips.</Tip></span>
            <SegmentedControl<BodySex | ""> block label="Body-fat formula" value={draft.sex} onChange={set("sex")} options={[{ value: "male", label: "Male" }, { value: "female", label: "Female" }]} />
          </div>
          {draft.sex === "female" && <TextField numeric label={`Hips (${lu})`} tip="Around the widest part of your bottom, feet together." value={draft.hip} onChange={set("hip")} />}
          <div className="ip-tiles">
            <StatTile label={<Term id="whtr">Waist ÷ height</Term>} value={whtr ? whtr.toFixed(2) : "–"} note={whtr ? whtrLabel(whtr) : undefined} />
            <StatTile label={<Term id="body-fat">Body fat</Term>} value={bf ? `~${Math.round(bf)}` : "–"} unit={bf ? "%" : undefined} note={bf ? "±3–4%" : undefined} />
            <StatTile label={<Term id="lean-mass">Lean mass</Term>} value={lean ? round1(toWeightUnit(lean, u)) : "–"} unit={lean ? u : undefined} />
            <StatTile label={<Term id="ffmi">FFMI</Term>} value={ffmi ? ffmi.toFixed(1) : "–"} />
          </div>
          <p className="ip-pl-hint">Estimates from a tape measure, not medical advice.</p>
        </>
      )}

      {tab === "build" && (
        <>
          <p className="ip-modal-lede">Are these short, average or long for your height? Tap a ? to see how to check. You only need to do this once.</p>
          <LeverRow label="Thighs" tip={<Lines check="Squat to parallel side-on to a mirror, arms crossed on your chest." long="Your hips sit far behind your heels and your chest drops forward." average="Somewhere between." short="You stay upright easily." />} value={draft.thighs} onChange={set("thighs")} />
          <LeverRow label="Arms" tip={<Lines check="Stand tall, arms relaxed at your sides." long="Your fingertips reach below mid-thigh." average="About mid-thigh." short="Well above mid-thigh." />} value={draft.arms} onChange={set("arms")} />
          <LeverRow label="Torso" tip={<Lines check="Sit tall on a bench next to someone your height." long="You sit taller than them." average="About the same." short="You sit shorter." />} value={draft.torso} onChange={set("torso")} />
          <p className="ip-pl-hint">Long thighs make you lean forward in a deep squat. Long arms make deadlifts easier and the bench press harder. The AI uses this to pick exercise variations that suit you.</p>
        </>
      )}

      {tab === "appetite" && (
        <>
          <p className="ip-modal-lede">Two quick questions. They help the coach suggest how fast to change your weight.</p>
          <div className="ip-pl-field">
            <span className="ip-select-label">When you eat a bit more for a few weeks<Tip help below label="About weight gain">Think of a holiday or a few weeks of bigger meals. Did the scales go up quickly, hardly move, or something in between?</Tip></span>
            <SegmentedControl<"" | "easily" | "average" | "hard"> block label="Weight gain" value={draft.gain} onChange={set("gain")} options={[{ value: "easily", label: "Gain easily" }, { value: "average", label: "Somewhere between" }, { value: "hard", label: "Hardly gain" }]} />
          </div>
          <div className="ip-pl-field">
            <span className="ip-select-label">Your appetite on most days<Tip help below label="About appetite"><span className="ip-tip-lines"><span><b>Small:</b> you skip meals without noticing, or feel full quickly.</span><span><b>Normal:</b> neither.</span><span><b>Big:</b> you're hungry again soon after eating.</span></span></Tip></span>
            <SegmentedControl<"" | "low" | "average" | "high"> block label="Appetite" value={draft.hunger} onChange={set("hunger")} options={[{ value: "low", label: "Small" }, { value: "average", label: "Normal" }, { value: "high", label: "Big" }]} />
          </div>
        </>
      )}
    </Modal>
  );
}

/** A build tip: how to check, then one line each for long, average and short. */
function Lines({ check, long, average, short }: { check: string; long: string; average: string; short: string }) {
  return (
    <span className="ip-tip-lines">
      <span><b>Check:</b> {check}</span>
      <span><b>Long:</b> {long}</span>
      <span><b>Average:</b> {average}</span>
      <span><b>Short:</b> {short}</span>
    </span>
  );
}

function LeverRow({ label, tip, value, onChange }: { label: string; tip: React.ReactNode; value: Lever | ""; onChange: (v: string) => void }) {
  return (
    <div className="ip-pl-field">
      <span className="ip-select-label">{label}<Tip help below label={`How to check your ${label.toLowerCase()}`}>{tip}</Tip></span>
      <SegmentedControl<Lever | ""> block label={label} value={value} onChange={onChange} options={LEVER_OPTIONS} />
    </div>
  );
}

function fromProfile(p: UserProfile) {
  const b = p.body;
  const e = latestBody(b);
  const u = p.unit;
  return {
    weight: e?.weightKg ? show(toWeightUnit(e.weightKg, u)) : "",
    height: b?.heightCm ? show(toLengthUnit(b.heightCm, u)) : "",
    waist: e?.waistCm ? show(toLengthUnit(e.waistCm, u)) : "",
    neck: e?.neckCm ? show(toLengthUnit(e.neckCm, u)) : "",
    hip: e?.hipCm ? show(toLengthUnit(e.hipCm, u)) : "",
    sex: (b?.sex ?? "") as BodySex | "",
    thighs: (b?.build?.thighs ?? "") as Lever | "",
    arms: (b?.build?.arms ?? "") as Lever | "",
    torso: (b?.build?.torso ?? "") as Lever | "",
    gain: (b?.appetite?.gain ?? "") as "" | "easily" | "average" | "hard",
    hunger: (b?.appetite?.hunger ?? "") as "" | "low" | "average" | "high",
  };
}

/** The first day of the phase you're in, as YYYY-MM-DD. Movement is checked again once from then. */
function phaseStart(p: UserProfile): string {
  const qp = p.quarterPlan;
  const ph = getPhaseForWeek(qp, qp.currentWeek);
  return isoDate(weekStartDate(qp.startDate ?? nextMonday(), ph.startWeek));
}

/** Card 5: the latest movement checks. They're done here, and checking again is suggested at the start of each phase. */
export function MovementCard({ profile, onUpdate }: { profile: UserProfile; onUpdate: Update }) {
  const [open, setOpen] = useState(false);
  const latest = latestMovement(profile);
  const due = !!latest && latest.date < phaseStart(profile) && isoDate(new Date()) >= phaseStart(profile);
  const lu = lengthUnit(profile.unit);
  const limited = latest ? MOVEMENT_TESTS.filter((t) => isLimited(t, latest.results[t.id])).length : 0;
  return (
    <>
      <PlanCard
        icon={PersonStanding} title="Movement"
        sub={latest
          ? `${limited} limited · checked ${shortDate(latest.date)}${due ? " · new phase, worth checking again" : " · check again when a phase starts"}`
          : `Optional · ${MOVEMENT_TESTS.length} checks at home, about 10 minutes, no gear`}
        aside={<Button size="sm" variant="primary" icon={PersonStanding} onClick={() => setOpen(true)}>{latest ? "Check again" : "Check now"}</Button>}
      >
        {latest ? (
          <div className="ip-movement-results">
            <p className="ip-pl-hint">Checked {shortDate(latest.date)} · {due ? "A new phase has started. Check again when ready." : "Limited movements guide your warm-ups."}</p>
            {([
              { status: true, title: "Limited", tone: "limited" },
              { status: false, title: "OK", tone: "ok" },
              { status: null, title: "Not done", tone: "pending" },
            ] as const).map(({ status, title, tone }) => {
              const checks = MOVEMENT_TESTS.filter((t) => isLimited(t, latest.results[t.id]) === status);
              if (!checks.length) return null;
              return (
                <section key={tone} data-result={tone}>
                  <h3>{title} · {checks.length}</h3>
                  {checks.map((t) => (
                    <div key={t.id} className="ip-pl-move">
                      <div><b>{t.name}</b><small>{t.what}</small></div>
                      <span className="ip-pl-move-v">{formatResult(t, latest.results[t.id], profile.unit, lu)}</span>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        ) : (
          <div className="ip-pl-empty-row">See how your ankles, hips, back and shoulders move. Each check shows you how to do it. Anything limited gets mobility work in your warm-ups. Check again at the start of each phase.</div>
        )}
      </PlanCard>
      <MovementModal open={open} onClose={() => setOpen(false)} profile={profile} onUpdate={onUpdate} />
    </>
  );
}

/** The movement checks one at a time: how to do it, then the result. */
function MovementModal({ open, onClose, profile, onUpdate }: { open: boolean; onClose: () => void; profile: UserProfile; onUpdate: Update }) {
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) { setIdx(0); setResults({}); }
  }
  const def = MOVEMENT_TESTS[idx];
  const prev = latestMovement(profile)?.results[def.id];
  const lu = lengthUnit(profile.unit);
  const done = MOVEMENT_TESTS.filter((t) => hasResult(results[t.id])).length;
  const last = idx === MOVEMENT_TESTS.length - 1;

  const save = () => {
    const kept = Object.fromEntries(Object.entries(results).filter(([, r]) => hasResult(r)));
    // Skipped checks keep their last result.
    onUpdate((p) => {
      const before = latestMovement(p)?.results ?? {};
      const carried = Object.fromEntries(MOVEMENT_TESTS.filter((t) => hasResult(before[t.id])).map((t) => [t.id, before[t.id]]));
      return { ...p, movement: { date: isoDate(new Date()), results: { ...carried, ...kept } } };
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={`Profile · Movement · check ${idx + 1} of ${MOVEMENT_TESTS.length}`}
      title={def.name}
      footer={
        <>
          <Button variant="ghost" icon={ChevronLeft} disabled={idx === 0} onClick={() => setIdx(idx - 1)}>Back</Button>
          <span className="ip-pl-grow" />
          {!last && <Button iconRight={ChevronRight} onClick={() => setIdx(idx + 1)}>{hasResult(results[def.id]) ? "Next" : "Skip"}</Button>}
          <Button variant="primary" disabled={done === 0} onClick={save}>Save {done} of {MOVEMENT_TESTS.length}</Button>
        </>
      }
    >
      <div className="ip-pl-dots" aria-hidden>
        {MOVEMENT_TESTS.map((t, i) => <i key={t.id} className={cx(i === idx && "is-on", hasResult(results[t.id]) && "is-done")} />)}
      </div>
      <p className="ip-modal-lede">{def.what}. <a className="ip-pl-linkbtn" href={testVideoUrl(def)} target="_blank" rel="noopener noreferrer">Watch how on YouTube</a></p>
      <ol className="ip-wk-steps">{def.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      {def.passIf && <div className="ip-wk-note">Pass if: {def.passIf}.</div>}
      <TestInputs def={def} r={results[def.id] ?? {}} unit={profile.unit} lengthUnit={lu} onChange={(patch) => setResults((r) => ({ ...r, [def.id]: { ...r[def.id], ...patch } }))} />
      {prev && hasResult(prev) && <p className="ip-pl-hint">Last time: {formatResult(def, prev, profile.unit, lu)}</p>}
      <p className="ip-pl-hint">Skip any check that hurts. Skipped checks keep their last result.</p>
    </Modal>
  );
}
