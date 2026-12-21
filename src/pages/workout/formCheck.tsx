/* Form check in a session: film a set, copy a prompt into any AI that takes video, paste the answer back.
 * The tool sheet, the full-prompt pop-up and the "Your form" section of the right panel. Styles: ./Workout.css. */
import { useMemo, useState } from "react";
import { Copy, Eye } from "lucide-react";
import type { ExerciseDBItem, FormCheck, SessionExercise, UserProfile } from "../../types";
import { formChecksFor, formGuide, lastFormFix, parseFormReply, type FormEntry, type FormGuide } from "../../training/formCheck";
import { formPromptParts } from "../../ai/prompts/formCheck";
import { Button, Modal, Tag, useToast } from "../../components/ui";
import { setText } from "../../training/timedSets";

/** The set a form check is saved to: the last one done, else the first. */
function formTargetSet(ex: SessionExercise) {
  const done = ex.sets.map((s, i) => ({ s, i })).filter(({ s }) => s.completed);
  const pick = done.at(-1) ?? (ex.sets[0] ? { s: ex.sets[0], i: 0 } : null);
  return pick ? { id: pick.s.id, n: pick.i + 1, set: pick.s } : null;
}

function useFormPrompt(profile: UserProfile, ex: SessionExercise, db: ExerciseDBItem | undefined, session: SessionExercise[]) {
  const guide = formGuide(ex.exerciseId, db ?? { name: ex.exerciseName, category: "strength", equipment: ex.equipment, primaryMuscles: ex.primaryMuscles });
  const target = formTargetSet(ex);
  const s = target?.set;
  const set = s && (s.weight || s.reps || s.seconds) ? `${s.seconds ? setText(s, profile.unit) : `${s.weight ? `${s.weight} ${profile.unit} × ` : ""}${s.reps} reps`}${s.rpe ? `, RPE ${s.rpe}` : ""}` : undefined;
  const lastFix = lastFormFix(profile.workoutHistory, session, ex.exerciseId, ex.exerciseName);
  const parts = formPromptParts({ profile, exerciseName: ex.exerciseName, guide, set, lastFix });
  return { guide, target, parts, text: parts.map((p) => p.text).join("") };
}

async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/** The form check pop-up: how to film, the prompt to copy, and the answer to paste back. */
export function FormCheckModal({ open, profile, exercise, db, session, onSave, onClose }: {
  open: boolean;
  profile: UserProfile;
  exercise: SessionExercise;
  db?: ExerciseDBItem;
  session: SessionExercise[];
  onSave: (setId: string, check: FormCheck) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const { guide, target, parts, text } = useFormPrompt(profile, exercise, db, session);
  const [full, setFull] = useState(false);
  const [paste, setPaste] = useState("");
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) { setWasOpen(open); if (open) { setFull(false); setPaste(""); } }
  const parsed = useMemo(() => (paste.trim() ? parseFormReply(paste) : null), [paste]);

  const doCopy = async () => {
    const ok = await copy(text);
    toast(ok ? { title: "Prompt copied", body: "Paste it into Gemini, ChatGPT or any AI that takes video, with your clip.", tone: "success" } : { title: "Couldn't copy", body: "Show the full prompt and copy it from there.", tone: "error" });
  };
  const save = () => {
    if (!parsed || !target) return;
    onSave(target.id, parsed);
    toast({ title: `Form check saved to set ${target.n}`, tone: "success" });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      front
      size="lg"
      eyebrow={`Form check · ${guide.family.label}`}
      title={exercise.exerciseName}
      footer={<><Button variant="ghost" onClick={onClose}>Close</Button><Button variant="primary" disabled={!parsed || !target} onClick={save}>Save to set {target?.n ?? 1}</Button></>}
    >
      <section className="ip-wk-fc-step">
        <span className="ip-wk-fc-n">1</span>
        <div>
          <h3>Film one set {guide.view}</h3>
          <ul className="ip-wk-fc-tips">{guide.family.filming.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="ip-pl-hint">Your video stays on your phone. IronPulse never sees it.</p>
        </div>
      </section>
      <section className="ip-wk-fc-step">
        <span className="ip-wk-fc-n">2</span>
        <div>
          <h3>Copy the prompt</h3>
          <p className="ip-pl-hint">Paste it into Gemini, ChatGPT or any AI that takes video, with your clip. Highlighted parts come from your profile and this set; the checklist is {guide.ownCues ? `for ${exercise.exerciseName}` : `for the ${guide.family.label.toLowerCase()} family`}.</p>
          {full
            ? <div className="ip-wk-fc-full">{parts.map((p, i) => (p.user ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</div>
            : <div className="ip-wk-fc-prompt" aria-hidden>{text}</div>}
          <div className="ip-wk-row">
            <Button size="sm" variant="primary" icon={Copy} onClick={doCopy}>Copy prompt</Button>
            <Button size="sm" variant="ghost" icon={Eye} onClick={() => setFull((f) => !f)}>{full ? "Show less" : "See the full prompt"}</Button>
          </div>
        </div>
      </section>
      <section className="ip-wk-fc-step">
        <span className="ip-wk-fc-n">3</span>
        <div>
          <h3>Paste the answer <small>Optional</small></h3>
          <p className="ip-pl-hint">It's saved to set {target?.n ?? 1}{target?.set.completed ? ", the last one you ticked" : ""}, and shows under Your form next time.</p>
          <textarea name="form-answer" className="ip-input ip-textarea" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"GOOD: …\nFIX 1: …\nFIX 2: …\nSAFETY: …\nNEXT SET: …"} aria-label="The AI's answer" />
          {parsed && <FormCheckView check={parsed} />}
        </div>
      </section>
    </Modal>
  );
}

/** One form check: good, fixes, safety and next set. */
function FormCheckView({ check }: { check: FormCheck }) {
  if (check.note) return <div className="ip-wk-fc-parsed"><div><b>Note</b><span>{check.note}</span></div><p className="ip-wk-note-s">This wasn't in the usual format, so the whole answer is kept as a note.</p></div>;
  return (
    <div className="ip-wk-fc-parsed">
      {check.good && <div className="is-good"><b>Good</b><span>{check.good}</span></div>}
      {check.fixes.map((f, i) => <div key={i} className="is-fix"><b>Fix {check.fixes.length > 1 ? i + 1 : ""}</b><span>{f}</span></div>)}
      <div className={check.safety ? "is-safety" : undefined}><b>Safety</b><span>{check.safety ?? "None flagged."}</span></div>
      {check.next && <div><b>Next set</b><span>{check.next}</span></div>}
    </div>
  );
}

/** The right panel's "Your form" section: how to film this lift, and past form checks. */
export function YourFormSection({ profile, exercise, db, session, week }: { profile: UserProfile; exercise: SessionExercise; db?: ExerciseDBItem; session: SessionExercise[]; week: number }) {
  const guide: FormGuide = formGuide(exercise.exerciseId, db ?? { name: exercise.exerciseName, category: "strength", equipment: exercise.equipment, primaryMuscles: exercise.primaryMuscles });
  const entries: FormEntry[] = formChecksFor(profile.workoutHistory, session, exercise.exerciseId, exercise.exerciseName, week).slice(0, 5);
  return (
    <>
      <div className="ip-wk-sec-h"><h3>Your form</h3><span>{guide.family.label}</span></div>
      {entries.length > 0 ? (
        <div className="ip-wk-fc-hist">
          {entries.map((e, i) => (
            <div key={i} className="ip-wk-fc-item">
              <span className="ip-label">{e.now ? "This session" : `Week ${e.week ?? "?"}`} · {new Date(e.check.at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}{e.reps ? ` · ${e.weight ? `${e.weight} ${profile.unit} × ` : ""}${e.reps}` : ""}</span>
              {e.check.note ? <span>{e.check.note.slice(0, 240)}{e.check.note.length > 240 ? "…" : ""}</span> : (
                <>
                  {e.check.good && <span><Tag size="sm" tone="ready">Good</Tag> {e.check.good}</span>}
                  {e.check.fixes.map((f, k) => <span key={k}><Tag size="sm" tone="recover">Fix</Tag> {f}</span>)}
                  {e.check.safety && <span><Tag size="sm" tone="tired">Safety</Tag> {e.check.safety}</span>}
                </>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="ip-wk-note-s">No form checks for this movement yet. Tap <b>Form check</b> at the top of this panel.</p>
      )}
    </>
  );
}
