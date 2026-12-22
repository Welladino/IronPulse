/* Plan step 2: which days you train, your tracks, and how the 12 weeks progress.
   The cards live in TrackDayGrid, ProgressionCard and TestingModal; shared pieces in trackParts. */
import React, { useState } from "react";
import { Layers, Check, ChevronRight, ClipboardCheck, Dumbbell, Plus, Trash2 } from "lucide-react";
import { QuarterPlanConfig, SplitStyle, TrackStyle, TrainingMethod, TrainingTrack, TrainingTrackType, UserProfile } from "../../types";
import { uid } from "../../data/storage";
import { GOAL_OPTIONS, SPLIT_OPTIONS, TRACK_PRESETS, methodOptionsFor, methodsOf, styleOptionsFor, stylesOf, presetFor } from "../../planning/tracks";
import { PROGRESSIONS, progressionOf, syncPhases } from "../../planning/phases";
import { WEEKDAYS, dayList } from "../../planning/weeks";
import { canAlsoBeEverySession, canBeAway, dropWarmupsFromPlan, hasOwnDays, isAddon, isWarmupTrack, trackDays, warmupBefore, warmupSessionTypes, withTrackDays } from "../../planning/schedule";
import { Button, Modal, MultiSelect, SegmentedControl, Tag, TermText, TextField } from "../../components/ui";
import { DEFAULT_TESTING } from "../../planning/testDays";
import { cx } from "../../components/ui/utils";
import { PlanCard, Switch } from "./parts";
import { ICON, Stepper, iconClass, summary, type Update } from "./trackParts";
import { DayGrid } from "./TrackDayGrid";
import { ProgressCard } from "./ProgressionCard";
import { TestingModal, testingSummary } from "./TestingModal";

export function StepTracks({ profile, onUpdate, onGoProfile }: { profile: UserProfile; onUpdate: Update; onGoProfile?: () => void }) {
  const tracks = profile.quarterPlan.tracks ?? [];
  const [editId, setEditId] = useState<string | null>(null);
  const [testOpen, setTestOpen] = useState(false);
  const map = trackDays(tracks);
  const testing = profile.quarterPlan.testing ?? DEFAULT_TESTING;

  const setTracks = (next: TrainingTrack[]) =>
    onUpdate((p) => ({ ...p, quarterPlan: syncPhases({ ...p.quarterPlan, tracks: next } as QuarterPlanConfig) }), true);
  const patch = (id: string, change: Partial<TrainingTrack>) => setTracks(withTrackDays(tracks).map((t) => (t.id === id ? { ...t, ...change } : t)));
  /** Which sessions the session warm-up goes before. Turning a kind off removes its warm-up from those days now, with no
   *  rebuild; turning one on marks the routine out of date, since those days need a warm-up written. */
  const setWarmupFor = (warm: TrainingTrack, type: TrainingTrackType, on: boolean) => {
    const kinds = warmupSessionTypes(tracks);
    const current = kinds.filter((k) => warmupBefore(warm, k));
    const next = on ? kinds.filter((k) => k === type || current.includes(k)) : current.filter((k) => k !== type);
    const warmupFor = next.length === kinds.length ? undefined : next;
    onUpdate((p) => dropWarmupsFromPlan({
      ...p,
      quarterPlan: syncPhases({ ...p.quarterPlan, tracks: withTrackDays(p.quarterPlan.tracks ?? []).map((t) => (t.id === warm.id ? { ...t, warmupFor } : t)) } as QuarterPlanConfig),
    }), on);
  };

  const add = (type: TrainingTrackType) => {
    const id = uid("trk");
    const base = { ...presetFor(type).defaults, id };
    setTracks(withTrackDays([...withTrackDays(tracks), base]));
    setEditId(id);
  };

  const editing = tracks.find((t) => t.id === editId) ?? null;
  const goalLabels = profile.goals.map((g) => GOAL_OPTIONS.find((o) => o.value === g)?.label ?? g);

  return (
    <>
      <DayGrid tracks={tracks} setTracks={setTracks} />

      <PlanCard icon={Layers} title="Your tracks" sub={`${tracks.filter((t) => t.enabled).length + (testing.enabled ? 1 : 0)} active`} flush>
        <div className="ip-pl-rows ip-track-list">
          {tracks.map((t) => {
            const Icon = ICON[t.type] ?? Dumbbell;
            return (
              <div key={t.id} className={cx("ip-pl-trow", !t.enabled && "is-off")}>
                <button type="button" className="ip-pl-trow-open" onClick={() => setEditId(t.id)} aria-label={`Change ${t.name}`}>
                  <span className={iconClass(t)}><Icon /></span>
                  <span className="ip-pl-trow-main">
                    <b><TermText text={t.name} /></b>
                    <span><TermText text={summary(t, map[t.id] ?? [])} /></span>
                  </span>
                  {t.enabled && isAddon(t) && <Tag className="ip-track-session" tone="ready" size="sm">{hasOwnDays(t) ? "+ Other sessions" : "Every session"}</Tag>}
                  <ChevronRight className="ip-pl-trow-go" aria-hidden />
                </button>
                <Switch on={t.enabled} label={`${t.name} track on`} onChange={(v) => patch(t.id, { enabled: v })} />
              </div>
            );
          })}
          <div className={cx("ip-pl-trow", !testing.enabled && "is-off")}>
            <button type="button" className="ip-pl-trow-open" onClick={() => setTestOpen(true)} aria-label="Change test days">
              <span className="ip-pl-track-ic is-t"><ClipboardCheck /></span>
              <span className="ip-pl-trow-main">
                <b>Test days</b>
                <span>{testingSummary(profile.quarterPlan)}</span>
              </span>
              <ChevronRight className="ip-pl-trow-go" aria-hidden />
            </button>
            <Switch
              on={testing.enabled}
              label="Test days on"
              onChange={(v) => {
                onUpdate((p) => ({ ...p, quarterPlan: { ...p.quarterPlan, testing: { ...(p.quarterPlan.testing ?? DEFAULT_TESTING), enabled: v } } }));
                if (v) setTestOpen(true);
              }}
            />
          </div>
        </div>
        <div className="ip-pl-addtiles">
          {TRACK_PRESETS.map((p) => {
            const have = tracks.some((t) => t.type === p.type);
            return (
              <button key={p.type} type="button" className="ip-pl-addtile" disabled={have} onClick={() => add(p.type)}>
                <b>{have ? <Check /> : <Plus />}{p.label}</b>
                <span>{have ? "In your tracks" : p.blurb}</span>
              </button>
            );
          })}
        </div>
      </PlanCard>

      <ProgressCard profile={profile} onUpdate={onUpdate} />
      <TestingModal open={testOpen} onClose={() => setTestOpen(false)} profile={profile} onUpdate={onUpdate} />

      <Modal
        open={!!editing}
        onClose={() => setEditId(null)}
        size="lg"
        eyebrow="Track"
        title={editing ? `Set up ${editing.name}` : "Set up track"}
        footer={editing && (
          <>
            <Button variant="danger" icon={Trash2} disabled={tracks.length <= 1} onClick={() => { setTracks(tracks.filter((x) => x.id !== editing.id)); setEditId(null); }}>Remove track</Button>
            <span className="ip-pl-grow" />
            <Button variant="primary" onClick={() => setEditId(null)}>Done</Button>
          </>
        )}
      >
        {editing && (() => {
          const own = editing.scheduleMode === "dedicated_days" && !isWarmupTrack(editing);
          const days = map[editing.id] ?? [];
          const others = tracks.filter((t) => t.id !== editing.id && hasOwnDays(t));
          const isStrength = editing.type === "Strength & Conditioning";
          const warm = isWarmupTrack(editing);
          const preview = !editing.enabled
            ? "This track is off, so the AI leaves it out."
            : warm
              ? `About ${editing.addonMinutes ?? 10} minutes at the start of ${editing.warmupFor ? "the sessions you pick below" : "every session"}, built for that day: a short pulse raiser, mobility for the joints the day's lifts use, and lighter ramp-up sets of the first lift. On days that load an injured joint, it adds that joint's prehab drills.`
            : own
              ? `${editing.name} on ${days.length ? dayList(days) : "no days yet"}. ${isStrength ? `Your 12 weeks (${PROGRESSIONS.find((o) => o.mode === progressionOf(profile.quarterPlan).mode)?.name}) only use the splits you pick here.` : "These sessions keep their own focus all quarter."}`
              : `A ${editing.addonMinutes ?? 10}-minute ${editing.addonWhen === "finisher" ? "finisher at the end" : "warm-up at the start"} of every session, listed under "${editing.addonWhen === "finisher" ? "Finisher" : "Warm-up"}" in each day.`;
          return (
            <>
              <div className="ip-pl-modal-head">
                <span className={iconClass(editing)}>{React.createElement(ICON[editing.type] ?? Dumbbell)}</span>
                <div className="ip-pl-grow"><b>{editing.enabled ? "In your week" : "Off"}</b><span>{presetFor(editing.type).blurb}</span></div>
                <Switch on={editing.enabled} label={`${editing.name} track on`} onChange={(v) => patch(editing.id, { enabled: v })} />
              </div>

              {!warm && (
                <div className="ip-pl-field">
                  <span className="ip-select-label">How it fits your week</span>
                  <SegmentedControl
                    block
                    label={`How ${editing.name} fits your week`}
                    value={editing.scheduleMode}
                    onChange={(v) => patch(editing.id, { scheduleMode: v, days: v === "dedicated_days" ? undefined : editing.days })}
                    options={[{ value: "dedicated_days", label: "Its own days" }, { value: "daily_addon", label: "Part of every session" }]}
                  />
                </div>
              )}

              {own ? (
                <div className="ip-pl-field">
                  <span className="ip-select-label">Your days</span>
                  <div className="ip-pl-daypick">
                    {WEEKDAYS.map((d, i) => {
                      const on = days.includes(i);
                      const other = others.find((t) => (map[t.id] ?? []).includes(i));
                      return (
                        <button key={d} type="button" aria-pressed={on} className={cx(!on && other && "is-other")} title={on && other ? `${editing.name} and ${other.name}: two sessions` : on ? editing.name : other ? other.name : "Rest"} onClick={() => patch(editing.id, { days: on ? days.filter((x) => x !== i) : [...days, i].sort((a, b) => a - b), daysPerWeek: Math.max(1, days.length + (on ? -1 : 1)) })}>
                          {d}<small>{on && other ? `+ ${other.name}` : on ? editing.name : other ? other.name : "Rest"}</small>
                        </button>
                      );
                    })}
                  </div>
                  <span className="ip-pl-hint">
                    {days.length} day{days.length === 1 ? "" : "s"} a week. Same as the grid on the Tracks page.
                    {(() => { const both = days.filter((i) => others.some((t) => (map[t.id] ?? []).includes(i))); return both.length ? ` On ${both.map((i) => WEEKDAYS[i]).join(", ")} you'll have a separate ${editing.name} session as well as the other track's.` : " Pick a day another track has to do both that day, as separate sessions."; })()}
                  </span>
                </div>
              ) : null}

              {own && canAlsoBeEverySession(editing) && (
                <div className="ip-pl-field">
                  <div className="ip-pl-field-h">
                    <span className="ip-select-label">Also part of your other sessions</span>
                    <Switch on={!!editing.alsoEverySession} label={`${editing.name} also part of your other sessions`} onChange={(v) => patch(editing.id, { alsoEverySession: v })} />
                  </div>
                  <span className="ip-pl-hint">
                    {editing.alsoEverySession
                      ? `${editing.name} has its own sessions on ${days.length ? dayList(days) : "its days"}, and a short ${editing.addonWhen === "finisher" ? "finisher" : "warm-up"} in your other sessions on the other days.`
                      : `Turn on to add a short ${editing.name} warm-up or finisher to your other sessions too.`}
                  </span>
                </div>
              )}

              {(!own || (editing.alsoEverySession && canAlsoBeEverySession(editing))) && (
                <div className="ip-pl-modal-grid">
                  {!warm && <div className="ip-pl-field">
                    <span className="ip-select-label">When</span>
                    <SegmentedControl
                      block
                      label="When in the session"
                      value={editing.addonWhen ?? "warmup"}
                      onChange={(v) => patch(editing.id, { addonWhen: v })}
                      options={[{ value: "warmup", label: "Warm-up" }, { value: "finisher", label: "Finisher" }]}
                    />
                  </div>}
                  <div className="ip-pl-field">
                    <span className="ip-select-label">Minutes</span>
                    <Stepper value={editing.addonMinutes ?? 10} label="Minutes" min={5} max={30} format={(v) => `${v} min`} onChange={(v) => patch(editing.id, { addonMinutes: v })} />
                  </div>
                </div>
              )}

              {warm && warmupSessionTypes(tracks).length > 0 && (
                <div className="ip-pl-field">
                  <span className="ip-select-label">Before which sessions</span>
                  <div className="ip-pl-warmfor">
                    {warmupSessionTypes(tracks).map((type) => {
                      const name = tracks.find((t) => hasOwnDays(t) && t.type === type)?.name ?? type;
                      return (
                        <div key={type} className="ip-pl-field-h">
                          <span className="ip-pl-warmfor-name">{React.createElement(ICON[type] ?? Dumbbell, { className: "ip-pl-warmfor-ic" })}{name}</span>
                          <Switch on={warmupBefore(editing, type)} label={`Session warm-up before ${name} sessions`} onChange={(v) => setWarmupFor(editing, type, v)} />
                        </div>
                      );
                    })}
                  </div>
                  <span className="ip-pl-hint">Turning one off takes its warm-up out of those days now. Turning one back on needs those days rebuilt.</span>
                </div>
              )}

              {own && canBeAway(editing) && days.length > 0 && (() => {
                const away = editing.awayDays ?? [];
                return (
                  <div className="ip-pl-field">
                    <span className="ip-select-label">Gym or no gym, each day</span>
                    <div className="ip-pl-where">
                      {days.map((d) => (
                        <div key={d} className="ip-pl-where-row">
                          <b>{WEEKDAYS[d]}</b>
                          <SegmentedControl
                            block
                            label={`Where you do ${editing.name} on ${WEEKDAYS[d]}`}
                            value={away.includes(d) ? "away" : "gym"}
                            onChange={(v) => patch(editing.id, { awayDays: v === "away" ? [...away, d].sort((a, b) => a - b) : away.filter((x) => x !== d) })}
                            options={[{ value: "gym", label: "At the gym" }, { value: "away", label: "No gym" }]}
                          />
                        </div>
                      ))}
                    </div>
                    <span className="ip-pl-hint">No gym means bodyweight, bands, and running or skipping. At the gym can use machines, bikes and rowers. Pick No gym on a lifting day if you do this at home, for example before bed.</span>
                  </div>
                );
              })()}

              {isStrength && (
                <MultiSelect<SplitStyle> block label="Splits to use" min={1} values={editing.splitStyles} options={SPLIT_OPTIONS.filter((o) => o.value !== "Mobility & Rehab Focus")} onChange={(v) => patch(editing.id, { splitStyles: v })} />
              )}

              {!warm && <div className="ip-pl-field">
                <span className="ip-select-label">Built for your goals</span>
                <div className="ip-pl-tags">
                  {goalLabels.map((g) => <Tag key={g} size="sm">{g}</Tag>)}
                  {onGoProfile && <button type="button" className="ip-pl-linkbtn" onClick={() => { setEditId(null); onGoProfile(); }}>Change in Profile</button>}
                </div>
              </div>}

              <div className="ip-pl-preview"><b>What the AI will do with this</b>{preview}</div>

              {!warm && <div className="ip-pl-modal-grid">
                {isStrength ? null : editing.type === "Injury Rehab & Mobility" ? (
                  <div className="ip-pl-field">
                    <span className="ip-select-label">Style</span>
                    <span className="ip-pl-hint">Its body areas come from your injuries.</span>
                  </div>
                ) : (
                  <MultiSelect<TrackStyle> block label="Style" min={1} values={stylesOf(editing)} options={styleOptionsFor(editing.type)} onChange={(v) => patch(editing.id, { styles: v })} />
                )}
                <MultiSelect<TrainingMethod> block label="Methods" min={1} values={methodsOf(editing)} options={methodOptionsFor(editing.type)} onChange={(v) => patch(editing.id, { trainingMethods: v })} />
              </div>}
              <TextField multiline rows={2} label="Notes for the AI" value={editing.notes ?? ""} placeholder={warm ? "e.g. Include a 5-minute bike" : "e.g. Keep sessions under an hour"} onChange={(v) => patch(editing.id, { notes: v })} />
            </>
          );
        })()}
      </Modal>
    </>
  );
}
