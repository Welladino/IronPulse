/* Plan step 3: the routine. Empty until the AI or you build it. */
import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, BarChart3, ChevronRight, Hand, Pencil, Play, PlayCircle, Plus, RefreshCw, Repeat, Sparkles, Trash2, Wand2 } from "lucide-react";
import { ExerciseDBItem, PlannedExercise, QuarterPhase, RoutineDay, UserProfile } from "../../types";
import { WEEKDAYS, dayList, dayNumbers, sessionMinutes, shortDayName } from "../../planning/weeks";
import { hasOwnDays, trackDays, weeklySessions } from "../../planning/schedule";
import { useIsPhone } from "../../hooks/useIsPhone";
import { KIND } from "./trackParts";
import { phaseClass, strengthSplitsOf, progressionDrafts, progressionOf, shortSplit } from "../../planning/phases";
import { PhaseBar } from "./trackParts";
import { Button, Callout, IconButton, Modal, Select, Tag, TermText, TextField } from "../../components/ui";
import { cx } from "../../components/ui/utils";
import { ExerciseThumb } from "../../components/ExerciseThumb";
import { Banner, PlanCard } from "./parts";
import { CoverageCard } from "./CoverageCard";
import { WhyCard } from "./WhyCard";
import { ReasonList } from "../../components/Reasons";
import { orderReason, orderWarnings, prescriptionReasons } from "../../planning/rationale";
import { focusOf } from "../../planning/coverage";

import type { BuildState } from "./buildStore";
export type { BuildState } from "./buildStore";

/** Short track names for the phone day cards, by track kind (KIND in trackParts.tsx). */
const KIND_LABEL: Record<string, string> = { s: "Strength", c: "Cardio", m: "Rehab", f: "Stretching", w: "Warm-up" };
const SECTION_LABEL = { warmup: "Warm-up", main: "Main work", finisher: "Finisher" } as const;
const sectionOf = (e: PlannedExercise) => e.section ?? "main";

const restLabel = (s: number) => (s < 60 ? `${s} s rest` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s rest` : `${s / 60} min rest`);
const REST = [30, 45, 60, 75, 90, 120, 150, 180, 240].map((s) => ({ value: String(s), label: restLabel(s) }));
const restOptions = (cur: number) => (REST.some((r) => r.value === String(cur)) ? REST : [...REST, { value: String(cur), label: restLabel(cur) }].sort((a, b) => Number(a.value) - Number(b.value)));

type Props = {
  profile: UserProfile;
  days: RoutineDay[];
  /** The phase's days before this week's rotation: where movements with no safe replacement this week are found. */
  baseDays: RoutineDay[];
  dayIdx: number;
  onDayIdx: (i: number) => void;
  editWeek: number | null;
  ownWeeks: number[];
  onEditWeek: (w: number | null) => void;
  build: BuildState;
  stale: boolean;
  exerciseMap: Map<string, ExerciseDBItem>;
  weekdayOf: Record<string, number>;
  /** Phases with their own days, and the one being edited. */
  phases: QuarterPhase[];
  phaseId: string | null;
  onPhase: (id: string) => void;
  onBuildAI: () => void;
  onBuildByHand: () => void;
  onRebuildDay: (i: number) => void;
  onOpenRebuild: () => void;
  onKeepStale: () => void;
  onSetDays: (fn: (days: RoutineDay[]) => RoutineDay[]) => void;
  onAdd: (i: number) => void;
  onSwap: (i: number, exUid: string) => void;
  /** Ask the AI for swaps that suit the movement, your gear and injuries. */
  onSuggestSwap: (i: number, exUid: string) => void;
  /** The week whose movements are shown (they change week to week), and picking another. */
  week: number | null;
  onWeek: (w: number) => void;
  onRemove: (i: number, exUid: string) => void;
  onAddDay: () => void;
  onRemoveDay: (i: number) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  onStartDay: (day: RoutineDay) => void;
};

export function StepRoutine(p: Props) {
  const { profile, days, build } = p;
  const [moveUid, setMoveUid] = useState<string | null>(null);
  const [dayOpen, setDayOpen] = useState(false);
  const [daySheet, setDaySheet] = useState(false);
  const phone = useIsPhone();
  const activeInjuries = profile.injuries.filter((i) => i.active);
  const tracks = (profile.quarterPlan.tracks ?? []).filter((t) => t.enabled);
  const trackMap = trackDays(profile.quarterPlan.tracks ?? []);

  if (build.status === "building") return <Building build={build} />;

  if (days.length === 0) {
    return (
      <>
        {build.status === "failed" && (
          <Banner
            tone="err"
            icon={AlertTriangle}
            title="The AI couldn't build your routine"
            actions={<><Button size="sm" variant="primary" icon={RefreshCw} onClick={p.onBuildAI}>Try again</Button><Button size="sm" icon={Hand} onClick={p.onBuildByHand}>Build by hand</Button></>}
          >
            {build.error} Your profile and tracks are saved.
          </Banner>
        )}
        <div className="ip-pl-empty">
          <span className="ip-pl-spark"><Sparkles /></span>
          <h3>No routine yet</h3>
          <p>The AI builds your week from what you've told it. You can change any movement afterwards, or build the whole thing yourself.</p>
          <div className="ip-pl-uses">
            {profile.goals.map((g) => <Tag key={g} tone="volt">{g}</Tag>)}
            <Tag>{profile.equipment.join(", ")}</Tag>
            {activeInjuries.map((i) => <Tag key={i.id} tone="recover">Avoid: {i.area}</Tag>)}
            {tracks.map((t) => <Tag key={t.id} tone="info">{t.name}{hasOwnDays(t) ? ` · ${dayList(trackMap[t.id] ?? [])}` : " · every session"}</Tag>)}
          </div>
          <div style={{ width: "100%", maxWidth: 520 }}>
            <PhaseBar drafts={progressionDrafts(progressionOf(profile.quarterPlan), strengthSplitsOf(profile.quarterPlan.tracks ?? []))} />
            <p className="ip-pl-hint" style={{ marginTop: 6 }}>Each phase gets its own days, so the split changes as the weeks go on.</p>
          </div>
          <div className="ip-pl-row-c">
            <Button variant="primary" icon={Sparkles} onClick={p.onBuildAI}>Build with AI</Button>
            <Button icon={Hand} onClick={p.onBuildByHand}>Build by hand</Button>
          </div>
        </div>
      </>
    );
  }

  const i = Math.min(p.dayIdx, days.length - 1);
  const day = days[i];
  // Sessions on the same weekday share a day number (D1 for Monday's strength, cardio and stretching).
  const numbers = dayNumbers(profile.quarterPlan, days.map((d) => ({ ...d, weekday: p.weekdayOf[d.id] ?? d.weekday })));
  const key = (n: number) => `D${numbers[days[n]?.id] ?? n + 1}`;
  const setDay = (fn: (d: RoutineDay) => RoutineDay) => p.onSetDays((list) => list.map((d, n) => (n === i ? fn(d) : d)));
  const reorder = (from: number, dir: -1 | 1) => setDay((d) => {
    const list = [...d.exercises];
    const source = list.findIndex((e) => e.uid === day.exercises[from]?.uid);
    const destination = list.findIndex((e) => e.uid === day.exercises[from + dir]?.uid);
    if (source < 0 || destination < 0) return d;
    const [x] = list.splice(source, 1);
    list.splice(destination, 0, x);
    return { ...d, exercises: list };
  });

  const focus = focusOf(profile);
  const warnings = orderWarnings(day, p.exerciseMap, focus);
  const phase = p.phases.find((ph) => ph.id === p.phaseId);

  // Movements with no safe replacement this week (planning/rotation.ts): shown greyed out where they sit, not dropped.
  const blockedIds = new Set(p.editWeek === null && p.week !== null ? (profile.quarterPlan.rotation?.blocked ?? []).filter((b) => b.startsWith(`${p.week}:`)).map((b) => b.slice(String(p.week).length + 1)) : []);
  const base = p.baseDays.find((d) => d.id === day.id);
  const shownByUid = new Map(day.exercises.map((e) => [e.uid, e]));
  const rows: { ex: PlannedExercise; blocked: boolean }[] = blockedIds.size && base
    ? [
        ...base.exercises.flatMap((e) => (blockedIds.has(e.uid) ? [{ ex: e, blocked: true }] : shownByUid.has(e.uid) ? [{ ex: shownByUid.get(e.uid)!, blocked: false }] : [])),
        ...day.exercises.filter((e) => !base.exercises.some((b) => b.uid === e.uid)).map((ex) => ({ ex, blocked: false })),
      ]
    : day.exercises.map((ex) => ({ ex, blocked: false }));
  const blockedDays = p.editWeek === null && p.week !== null
    ? p.baseDays.map((d, n) => ({ d, n })).filter(({ d }) => d.exercises.some((e) => (profile.quarterPlan.rotation?.blocked ?? []).includes(`${p.week}:${e.uid}`)))
    : [];

  // Group warm-up, main work and finisher when the AI marked them; keep the order otherwise.
  const grouped = rows.some(({ ex }) => ex.section && ex.section !== "main");

  const move = day.exercises.find((e) => e.uid === moveUid) ?? null;
  const moveIdx = move ? day.exercises.indexOf(move) : -1;
  const moveDb = move ? p.exerciseMap.get(move.exerciseId) : undefined;
  const patchMove = (patch: Partial<PlannedExercise>) => setDay((d) => ({ ...d, exercises: d.exercises.map((x) => (x.uid === moveUid ? { ...x, ...patch } : x)) }));
  const dayBody = (
    <>
      {warnings.length > 0 && <div className="ip-pl-orderwarn"><Callout tone="caution">{warnings.map((w) => w.text).join(" ")}</Callout></div>}
      {rows.length === 0 ? (
        <div className="ip-pl-empty-row">
          Nothing on {key(i)} yet.
          <div className="ip-pl-row-c">
            <Button size="sm" variant="primary" icon={Sparkles} onClick={() => p.onRebuildDay(i)}>Let AI fill this day</Button>
            <Button size="sm" icon={Plus} onClick={() => p.onAdd(i)}>Add from Library</Button>
          </div>
        </div>
      ) : (
        <ol className="ip-pl-rows ip-pl-moves">
          {rows.map(({ ex, blocked }, n) => (
            <React.Fragment key={ex.uid}>
            {grouped && (n === 0 || sectionOf(rows[n - 1].ex) !== sectionOf(ex)) && (
              <li className="ip-pl-grouph" aria-hidden>
                {SECTION_LABEL[sectionOf(ex)]}
                {ex.track && <Tag size="sm" tone={sectionOf(ex) === "main" ? "neutral" : sectionOf(ex) === "warmup" ? "ready" : "info"}>{ex.track} track</Tag>}
              </li>
            )}
            {blocked ? (
            <li className="ip-pl-trow is-blocked">
              <div className="ip-pl-trow-open">
                <ExerciseThumb exercise={p.exerciseMap.get(ex.exerciseId)} name={ex.exerciseName} sizeClass="w-11 h-11" />
                <span className="ip-pl-trow-main">
                  <b>{ex.exerciseName}</b>
                  <span>No safe replacement this week · left out of your workout</span>
                </span>
              </div>
              <IconButton size="sm" variant="ghost" icon={Repeat} label={`Swap ${ex.exerciseName} for another movement`} onClick={() => p.onSwap(i, ex.uid)} />
              <IconButton size="sm" variant="danger-ghost" icon={Trash2} label={`Remove ${ex.exerciseName}`} onClick={() => p.onRemove(i, ex.uid)} />
            </li>
            ) : (
            <li className="ip-pl-trow">
              <button type="button" className="ip-pl-trow-open" onClick={() => setMoveUid(ex.uid)} aria-label={`Edit ${ex.exerciseName}`}>
                <ExerciseThumb exercise={p.exerciseMap.get(ex.exerciseId)} name={ex.exerciseName} sizeClass="w-11 h-11" />
                <span className="ip-pl-trow-main">
                  <b>{ex.exerciseName}</b>
                  <span>
                    <span className="ip-pl-trow-ph">{ex.targetSets} × {ex.targetReps} · {restLabel(ex.restSeconds).replace(" rest", "")} · </span>
                    <TermText text={ex.block} />{ex.byHand ? " · added by you" : ""}
                  </span>
                </span>
                <span className="ip-pl-trow-sr">{ex.targetSets} × {ex.targetReps}<small>{restLabel(ex.restSeconds)}</small></span>
                <ChevronRight className="ip-pl-trow-go" aria-hidden />
              </button>
            </li>
            )}
            </React.Fragment>
          ))}
        </ol>
      )}
    </>
  );
  const versionSelect = p.ownWeeks.length > 0 && (
          <Select<string>
            hideLabel
            label="Which version to edit"
            value={p.editWeek === null ? "base" : String(p.editWeek)}
            options={[{ value: "base", label: "Every week", hint: "The base routine" }, ...p.ownWeeks.map((w) => ({ value: String(w), label: `Week ${w} only`, hint: "Its own version from a rebuild" }))]}
            onChange={(v) => p.onEditWeek(v === "base" ? null : Number(v))}
          />
  );
  // How we built your plan and Muscles worked: cards that open in a pop-up, phone and desktop.
  const coverWeek = p.editWeek ?? p.week;
  const aboutCards = (
    <div className="ip-pl-about">
      {p.editWeek === null && <WhyCard profile={profile} />}
      {days.some((d) => d.exercises.length) && (
        <PlanCard icon={BarChart3} folded title="Muscles worked" sub={`Sets per muscle ${coverWeek ? `in week ${coverWeek}` : "this week"}, against weekly targets`}>
          <CoverageCard profile={profile} days={days} weekdayOf={p.weekdayOf} exerciseMap={p.exerciseMap} week={coverWeek} />
        </PlanCard>
      )}
    </div>
  );
  const allBlocked = profile.quarterPlan.rotation?.blocked ?? [];
  const awayKeys = new Set(weeklySessions(profile.quarterPlan.tracks ?? []).filter((x) => x.away).map((x) => `${x.weekday}:${x.track.name}`));
  const kindOf = (d: RoutineDay) => { const t = (profile.quarterPlan.tracks ?? []).find((x) => x.name === d.track); return t ? KIND[t.type] : "s"; };

  return (
    <>
      {aboutCards}
      {p.stale && (
        <Banner
          tone="warn"
          icon={AlertTriangle}
          title="Your profile or tracks changed since this routine was built"
          actions={<><Button size="sm" variant="primary" icon={Wand2} onClick={p.onOpenRebuild}>Rebuild…</Button><Button size="sm" onClick={p.onKeepStale}>Keep as is</Button></>}
        >
          Rebuild to fold the changes in, or keep the routine you have.
        </Banner>
      )}
      {build.status === "failed" && (
        <Banner tone="err" icon={AlertTriangle} title="The rebuild didn't work">{build.error} Nothing was changed.</Banner>
      )}
      {blockedDays.length > 0 && (
        <Banner tone="warn" icon={AlertTriangle} title="Some movements have no safe replacement this week" actions={<Button size="sm" onClick={p.onOpenRebuild}>Rebuild…</Button>}>
          They're greyed out on {blockedDays.map(({ d, n }) => `${key(n)} ${WEEKDAYS[p.weekdayOf[d.id] ?? -1] ?? ""}`.trim()).join(", ")} and left out of your workout. Swap or remove them, or check your equipment and injuries and rebuild.
        </Banner>
      )}

      {p.phases.length > 0 && p.phaseId && p.editWeek === null && (
        <>
          <div className="ip-pl-field">
            <div className="ip-pl-field-h"><span className="ip-label">Your 12 weeks</span><span className="ip-pl-hint">You're in week {profile.quarterPlan.currentWeek}{p.week ? ` · showing week ${p.week}` : ""}</span></div>
            <div className="ip-pl-glance" role="group" aria-label="Pick a week">
              {Array.from({ length: 12 }, (_, w) => {
                const n = p.phases.findIndex((ph) => w + 1 >= ph.startWeek && w + 1 <= ph.endWeek);
                const ph = p.phases[n];
                return (
                  <button
                    key={w}
                    type="button"
                    aria-label={`Week ${w + 1}${p.ownWeeks.includes(w + 1) ? ", its own version" : ""}`}
                    aria-pressed={w + 1 === p.week}
                    className={cx(ph ? phaseClass(n, ph.setsDelta < 0) : "ip-pl-phX", w + 1 === profile.quarterPlan.currentWeek && "is-now", w + 1 === p.week && "is-sel")}
                    onClick={() => p.onWeek(w + 1)}
                  >
                    {ph ? (ph.setsDelta < 0 ? "L" : shortSplit(ph.splitName ?? "")) : ""}
                  </button>
                );
              })}
            </div>
            <div className="ip-pl-glance-lbl" aria-hidden>{Array.from({ length: 12 }, (_, w) => <span key={w}>{w + 1}</span>)}</div>
            <p className="ip-pl-hint" style={{ marginTop: 6 }}>Tap a week to see its movements. They change each week. Sets, reps and rest apply to every week of the phase.</p>
          </div>
          {phone ? (
            <div className="ip-pl-phchips" role="tablist" aria-label="Phases">
              {p.phases.map((ph, n) => (
                <button key={ph.id} type="button" role="tab" aria-selected={ph.id === p.phaseId} className="ip-pl-phchip" data-ph={ph.setsDelta < 0 ? "L" : (n % 6) + 1} onClick={() => p.onPhase(ph.id)}>
                  {ph.setsDelta < 0 ? "Lighter" : ph.name.replace(/^Phase \d+\s*·\s*/, "")}<small>W{ph.startWeek}{ph.endWeek > ph.startWeek ? `–${ph.endWeek}` : ""}</small>
                </button>
              ))}
            </div>
          ) : (
            <div className="ip-pl-phtabs" role="tablist" aria-label="Phases" style={{ gridTemplateColumns: p.phases.map((ph) => `${ph.endWeek - ph.startWeek + 1}fr`).join(" ") }}>
              {p.phases.map((ph, n) => (
                <button
                  key={ph.id}
                  type="button"
                  role="tab"
                  aria-selected={ph.id === p.phaseId}
                  className="ip-pl-phtab"
                  data-ph={ph.setsDelta < 0 ? "L" : (n % 6) + 1}
                  onClick={() => p.onPhase(ph.id)}
                >
                  <span>Weeks {ph.startWeek}{ph.endWeek > ph.startWeek ? `–${ph.endWeek}` : ""}</span>
                  <b>{ph.name.replace(/^Phase \d+\s*·\s*/, "")}</b>
                  <small>{ph.splitName}</small>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {!phone && (
        <>
        <div className="ip-pl-dayhead">
          <div className="ip-pl-daytabs" role="tablist" aria-label="Routine days">
            {days.map((d, n) => (
              <button key={d.id} type="button" role="tab" aria-selected={n === i} onClick={(e) => { e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" }); p.onDayIdx(n); }}>
                <span>{key(n)} · {WEEKDAYS[p.weekdayOf[d.id] ?? -1] ?? "Unscheduled"}</span>
                <b>{d.dayName}</b>
              </button>
            ))}
            <button type="button" className="ip-pl-daytab-add" onClick={p.onAddDay} aria-label="Add a day"><Plus /></button>
          </div>
          {versionSelect}
        </div>

        <PlanCard
          title={`${p.week && p.editWeek === null ? `Week ${p.week} · ` : ""}${key(i)} · ${day.dayName}`}
          sub={[day.focus, WEEKDAYS[p.weekdayOf[day.id] ?? -1] ? `lands on ${WEEKDAYS[p.weekdayOf[day.id] ?? 0]}` : ""].filter(Boolean).join(" · ") || "No focus set"}
          aside={<Button size="sm" variant="primary" icon={Pencil} onClick={() => setDayOpen(true)}>Edit day</Button>}
          flush
          footer={
            <>
              <Button size="sm" icon={Plus} onClick={() => p.onAdd(i)}>Add movement</Button>
              <Button size="sm" icon={Sparkles} onClick={() => p.onRebuildDay(i)}>Rebuild this day</Button>
              <span className="ip-pl-grow" />
              {day.exercises.length > 0 && <Button size="sm" variant="ghost" icon={Play} onClick={() => p.onStartDay(day)}>Train {key(i)} now</Button>}
            </>
          }
        >
          {dayBody}
        </PlanCard>

        </>
      )}
      {phone && (
        <>
          {versionSelect && <div className="ip-pl-dayhead">{versionSelect}</div>}
          <div className="ip-pl-field-h">
            <span className="ip-label">{p.week && p.editWeek === null ? `Week ${p.week} · ` : ""}{days.length} session{days.length === 1 ? "" : "s"}</span>
            <span className="ip-pl-hint">Tap a day</span>
          </div>
          <ul className="ip-pl-daylist">
            {days.map((d, n) => {
              const wd = p.weekdayOf[d.id];
              const kind = kindOf(d);
              const away = awayKeys.has(`${wd}:${d.track}`);
              const missing = (p.baseDays.find((b) => b.id === d.id)?.exercises ?? []).filter((e) => allBlocked.includes(`${p.week}:${e.uid}`)).length;
              return (
                <li key={d.id}>
                  <button type="button" className="ip-pl-daycard" aria-haspopup="dialog" onClick={() => { p.onDayIdx(n); setDaySheet(true); }}>
                    <span className="ip-pl-daycard-wd"><b>{key(n)}</b><span>{WEEKDAYS[wd ?? -1] ?? "—"}</span></span>
                    <i className={`ip-pl-daycard-bar is-${kind}`} aria-hidden />
                    <span className="ip-pl-daycard-main">
                      <b>{shortDayName(d.dayName)}</b>
                      <span>{KIND_LABEL[kind] ?? "Training"} · {d.exercises.length} movement{d.exercises.length === 1 ? "" : "s"}{d.exercises.length ? ` · ~${sessionMinutes(d, phase?.setsDelta)} min` : ""}</span>
                      {(away || missing > 0) && (
                        <span className="ip-pl-daycard-tags">
                          {away && <Tag size="sm" tone="info">No gym</Tag>}
                          {missing > 0 && <Tag size="sm" tone="recover">{missing} missing</Tag>}
                        </span>
                      )}
                    </span>
                    <ChevronRight className="ip-pl-trow-go" aria-hidden />
                  </button>
                </li>
              );
            })}
            <li><button type="button" className="ip-pl-daycard is-add" onClick={p.onAddDay}><Plus aria-hidden />Add a day</button></li>
          </ul>
          <Modal
            open={daySheet}
            onClose={() => setDaySheet(false)}
            size="lg"
            className="ip-pl-daysheet"
            eyebrow={`${p.week && p.editWeek === null ? `Week ${p.week} · ` : ""}${key(i)} · ${WEEKDAYS[p.weekdayOf[day.id] ?? -1] ?? "Unscheduled"}${awayKeys.has(`${p.weekdayOf[day.id]}:${day.track}`) ? " · No gym" : ""}`}
            title={day.dayName}
            footer={
              <>
                {day.exercises.length > 0 && <Button variant="ghost" icon={Play} onClick={() => p.onStartDay(day)}>Train {key(i)} now</Button>}
                <span className="ip-pl-grow" />
                <Button variant="primary" onClick={() => setDaySheet(false)}>Done</Button>
              </>
            }
          >
            {day.focus && <p className="ip-modal-lede">{day.focus}</p>}
            <div className="ip-pl-sheet-acts">
              <Button size="sm" icon={Pencil} onClick={() => setDayOpen(true)}>Edit day</Button>
              <Button size="sm" icon={Plus} onClick={() => p.onAdd(i)}>Add movement</Button>
              <Button size="sm" icon={Sparkles} onClick={() => p.onRebuildDay(i)}>Rebuild this day</Button>
            </div>
            <div className="ip-pl-sheet-list">{dayBody}</div>
          </Modal>
        </>
      )}

      <Modal
        open={!!move}
        onClose={() => setMoveUid(null)}
        size="lg"
        eyebrow={`${key(i)} · movement ${moveIdx + 1} of ${day.exercises.length}`}
        title={move?.exerciseName ?? "Movement"}
        footer={move && (
          <>
            <Button variant="danger" icon={Trash2} onClick={() => { setMoveUid(null); p.onRemove(i, move.uid); }}>Remove</Button>
            <IconButton icon={Sparkles} label="Suggest a swap (AI)" onClick={() => { setMoveUid(null); p.onSuggestSwap(i, move.uid); }} />
            <IconButton icon={Repeat} label="Swap for another movement" onClick={() => { setMoveUid(null); p.onSwap(i, move.uid); }} />
            <span className="ip-pl-grow" />
            <Button variant="primary" onClick={() => setMoveUid(null)}>Done</Button>
          </>
        )}
      >
        {move && (
          <>
            <div className="ip-pl-modal-head">
              <ExerciseThumb exercise={moveDb} name={move.exerciseName} sizeClass="w-14 h-14" />
              <div className="ip-pl-grow"><b>{move.block}</b><span>{moveDb ? moveDb.primaryMuscles.join(", ") : "Not in the movement list"}{move.byHand ? " · added by you" : ""}</span></div>
              {moveDb && <Button size="sm" icon={PlayCircle} onClick={() => p.onOpenDemo(moveDb)}>How to</Button>}
            </div>
            <div className="ip-pl-modal-grid">
              <TextField label="Sets" numeric value={move.targetSets} onChange={(v) => patchMove({ targetSets: Math.max(1, Math.min(10, Number(v.replace(/\D/g, "")) || 1)) })} />
              <TextField label="Reps or time" value={move.targetReps} placeholder="e.g. 8-12 or 45s" onChange={(v) => patchMove({ targetReps: v })} />
              <Select<string> block label="Rest between sets" value={String(move.restSeconds)} options={restOptions(move.restSeconds)} onChange={(v) => patchMove({ restSeconds: Number(v) })} />
              <Select<string> block label="Rest before the next movement" value={String(move.transitionRestSeconds)} options={restOptions(move.transitionRestSeconds)} onChange={(v) => patchMove({ transitionRestSeconds: Number(v) })} />
            </div>
            <TextField label="Notes" value={move.notes ?? ""} placeholder="e.g. Pause at the bottom" onChange={(v) => patchMove({ notes: v })} />
            <section className="ip-why-sec ip-pl-movewhy">
              <h4>Why this exercise, and why these numbers</h4>
              <ReasonList compact reasons={[orderReason(day, moveIdx, p.exerciseMap, focus), ...prescriptionReasons(move, days, p.exerciseMap, phase, profile)]} />
            </section>
            <div className="ip-pl-field">
              <span className="ip-select-label">Order</span>
              <div className="ip-pl-row-wrap" style={{ display: "flex", gap: 8 }}>
                <Button size="sm" icon={ArrowUp} disabled={moveIdx === 0} onClick={() => reorder(moveIdx, -1)}>Move up</Button>
                <Button size="sm" icon={ArrowDown} disabled={moveIdx === day.exercises.length - 1} onClick={() => reorder(moveIdx, 1)}>Move down</Button>
              </div>
            </div>
          </>
        )}
      </Modal>

      <Modal
        open={dayOpen}
        onClose={() => setDayOpen(false)}
        size="sm"
        eyebrow={key(i)}
        title="Edit day"
        footer={
          <>
            <Button variant="danger" icon={Trash2} disabled={days.length <= 1} onClick={() => { setDayOpen(false); setDaySheet(false); p.onRemoveDay(i); }}>Delete day</Button>
            <span className="ip-pl-grow" />
            <Button variant="primary" onClick={() => setDayOpen(false)}>Done</Button>
          </>
        }
      >
        <TextField label="Day name" value={day.dayName} onChange={(v) => setDay((d) => ({ ...d, dayName: v }))} />
        <TextField label="Focus" value={day.focus} placeholder="e.g. Push · chest, shoulders" onChange={(v) => setDay((d) => ({ ...d, focus: v }))} />
        <Select<string>
          block
          label="Lands on"
          value={String(p.weekdayOf[day.id] ?? 0)}
          options={WEEKDAYS.map((w, n) => {
            const other = days.find((d) => d.id !== day.id && p.weekdayOf[d.id] === n);
            return { value: String(n), label: w, hint: other ? `Also ${other.dayName}` : undefined };
          })}
          onChange={(v) => setDay((d) => ({ ...d, weekday: Number(v) }))}
        />
      </Modal>
    </>
  );
}

/* ---------- While the AI builds ---------- */

/** When each step starts, in seconds, for a whole-plan build (about 1–3 minutes) and for a smaller rebuild. */
const STEP_AT_LONG = [0, 6, 18, 35, 65, 110];
const STEP_AT_SHORT = [0, 3, 7, 12, 20, 30];

function Building({ build }: { build: Extract<BuildState, { status: "building" }> }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const secs = Math.max(0, Math.floor((now - build.startedAt) / 1000));
  const at = (build.long ? STEP_AT_LONG : STEP_AT_SHORT);
  const cur = Math.min(build.steps.length - 1, Math.max(0, at.filter((t) => secs >= t).length - 1));
  // Eases towards 95% over the expected time, so it keeps moving without claiming to be done.
  const expected = build.long ? 150 : 40;
  const pct = Math.round(95 * (1 - Math.exp(-secs / (expected / 2.2))));
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const slow = secs > expected + 30;
  return (
    <div className="ip-pl-empty ip-pl-build" aria-live="polite">
      <div className="ip-pl-orbit" aria-hidden>
        <span className="ip-pl-spark is-spin"><Sparkles /></span>
        <i /><i /><i />
      </div>
      <h3>{build.label}</h3>
      {build.long ? (
        <p><b>This takes 2–3 minutes.</b> The AI is writing every day of your 12 weeks. You can switch to another tab or app and come back; keep this tab open. The tab's title changes when it's ready.</p>
      ) : (
        <p>This usually takes under a minute.</p>
      )}
      <div className="ip-pl-bar" role="progressbar" aria-label="Building" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <span className="ip-pl-clock">{clock} elapsed{slow ? " · taking longer than usual, still working" : ""}</span>
      <ol className="ip-pl-building">
        {build.steps.map((s, i) => (
          <li key={s} className={cx(i < cur && "is-done", i === cur && "is-cur")}><i />{s}</li>
        ))}
      </ol>
    </div>
  );
}
