/* Workout panels: the two-panel frame, the sliding tool sheet and the right-hand visuals. Styles: ./Workout.css. */
import React, { useEffect, useRef, useState } from "react";
import { useIsPhone } from "../../lib/useIsPhone";
import { ChevronDown, ChevronLeft, ChevronRight, Dumbbell, Pause, Play, Video, X } from "lucide-react";
import { ExerciseDBItem } from "../../types";
import { formatMuscleName, getExerciseImageFallbackUrl, getExerciseImageUrl } from "../../lib/exerciseDb";
import { BottomSheet, IconButton, MuscleLegend, MuscleMap, SegmentedControl, StatTile, cx } from "../ui";

export { useIsPhone };

/**
 * Desktop: left panel (head, sliding views, tool sheet, bottom bar) beside the right panel.
 * Phone: one scrolling column. The right panel opens as a sheet from the bottom (phoneSheetOpen),
 * and the tool sheet and bottom bar stay pinned above the dock.
 */
export function WorkoutSplit({
  head,
  list,
  log,
  logOpen,
  sheet,
  bar,
  right,
  rightKey,
  phoneSheetOpen = false,
  onPhoneSheetClose,
  phoneLogFirst,
  phoneListLabel,
  phoneListOpen = false,
  onPhoneListClose,
  phoneSticky,
}: {
  head: React.ReactNode;
  list: React.ReactNode;
  log?: React.ReactNode;
  logOpen?: boolean;
  sheet?: React.ReactNode;
  bar: React.ReactNode;
  right: React.ReactNode;
  /** Changing this scrolls the right panel back to the top. */
  rightKey?: string;
  /** Phone: show the right panel as a bottom sheet. */
  phoneSheetOpen?: boolean;
  onPhoneSheetClose?: () => void;
  /** Phone: show only the logger; the list opens as a sheet (phoneListOpen) from a button on the page. */
  phoneLogFirst?: boolean;
  /** Phone: heading of the list sheet. */
  phoneListLabel?: string;
  phoneListOpen?: boolean;
  onPhoneListClose?: () => void;
  /** Phone: a slim bar that stays under the top bar while the page scrolls. */
  phoneSticky?: React.ReactNode;
}) {
  const phone = useIsPhone();
  const rightRef = useRef<HTMLElement>(null);
  useEffect(() => {
    rightRef.current?.scrollTo({ top: 0 });
  }, [rightKey]);

  if (phone) {
    return (
      <div className="ip-wk is-phone">
        <section className="ip-wk-left" aria-label="Workout">
          <div className="ip-wk-head">{head}</div>
          {phoneSticky && <div className="ip-wk-slim">{phoneSticky}</div>}
          <div className="ip-wk-flow">
            {phoneLogFirst && log ? log : list}
          </div>
          <div className="ip-wk-pin">
            {sheet ?? <ToolSheet open={false} />}
            <div className="ip-wk-bar">{bar}</div>
          </div>
        </section>
        <BottomSheet open={phoneSheetOpen} onClose={() => onPhoneSheetClose?.()} resetKey={rightKey}>
          {right}
        </BottomSheet>
        {phoneLogFirst && log && (
          <BottomSheet open={phoneListOpen} onClose={() => onPhoneListClose?.()}>
            <div className="ip-wk-listsheet">
              <span className="ip-label">{phoneListLabel ?? "All movements"}</span>
              {list}
            </div>
          </BottomSheet>
        )}
      </div>
    );
  }

  return (
    <div className="ip-wk">
      <section id="workout-controls" className="ip-wk-pane ip-wk-left" aria-label="Workout">
        <div className="ip-wk-head">{head}</div>
        <div className="ip-wk-stage">
          <div className={cx("ip-wk-track", logOpen && "is-log")}>
            <div className="ip-wk-view ip-wk-view-list" aria-hidden={logOpen || undefined}>{list}</div>
            <div className="ip-wk-view ip-wk-view-log" aria-hidden={!logOpen || undefined}>{log}</div>
          </div>
        </div>
      </section>
      <section ref={rightRef} className="ip-wk-pane ip-wk-right" aria-label="Visual">
        {right}
      </section>
      <footer className="ip-wk-pin">
        {sheet ?? <ToolSheet open={false} />}
        <div className="ip-wk-bar">{bar}</div>
      </footer>
    </div>
  );
}

/** Rises slowly above the bottom bar. Keeps the last content while it closes so the slide is smooth. */
export function ToolSheet({ open, title, onClose, children }: { open: boolean; title?: string; onClose?: () => void; children?: React.ReactNode }) {
  const last = useRef<{ title?: string; children?: React.ReactNode }>({});
  if (open) last.current = { title, children };
  const shown = open ? { title, children } : last.current;
  return (
    <div className={cx("ip-wk-sheet", open && "is-open")} aria-hidden={!open || undefined}>
      <div>
        {shown.title !== undefined && (
          <div className="ip-wk-sheet-in">
            <div className="ip-wk-sheet-head">
              <b>{shown.title}</b>
              {onClose && <IconButton size="sm" icon={X} label="Close" onClick={onClose} />}
            </div>
            {shown.children}
          </div>
        )}
      </div>
    </div>
  );
}

/** Right panel on the day picker: the body map for the chosen day. */
export function DayMusclePanel({
  eyebrow,
  title,
  primary,
  secondary,
  emptyHint,
  action,
}: {
  eyebrow: string;
  title: string;
  /** Sets per database muscle name. */
  primary: Record<string, number>;
  secondary: Record<string, number>;
  emptyHint?: string;
  /** Optional button under the hint, e.g. to start a freestyle session. */
  action?: React.ReactNode;
}) {
  const p = Object.entries(primary).sort((a, b) => b[1] - a[1]);
  const s = Object.entries(secondary).sort((a, b) => b[1] - a[1]);
  return (
    <div key={title} className="ip-wk-fade">
      <div className="ip-wk-vhead">
        <div>
          <span className="ip-label">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
      </div>
      <div className="ip-wk-map">
        <MuscleMap primary={p.map(([m]) => m)} secondary={s.map(([m]) => m)} counts={{ ...secondary, ...primary }} />
      </div>
      {emptyHint && <p className="ip-wk-hint">{emptyHint}</p>}
      {action && <div className="ip-wk-hint-act">{action}</div>}
      <div className="ip-wk-legend">
        <MuscleLegend />
        {(p.length > 0 || s.length > 0) && (
          <div className="ip-wk-musc">
            {p.map(([m, n]) => <span key={m} className="is-primary">{formatMuscleName(m)}<b>{n}</b></span>)}
            {s.map(([m, n]) => <span key={m} className="is-secondary">{formatMuscleName(m)}<b>{n}</b></span>)}
          </div>
        )}
      </div>
    </div>
  );
}

export function DemoFrames({ exercise, name }: { exercise?: ExerciseDBItem; name: string }) {
  const urls = (exercise?.images ?? []).map(getExerciseImageUrl).filter(Boolean) as string[];
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const shown = urls.map((_, i) => i).filter((i) => !failed[i]);
  useEffect(() => {
    setFrame(0);
    setFailed({});
  }, [exercise?.id]);
  useEffect(() => {
    if (!playing || shown.length < 2) return;
    const t = window.setInterval(() => setFrame((f) => (f + 1) % shown.length), 1200);
    return () => window.clearInterval(t);
  }, [playing, shown.length]);
  const step = (d: number) => setFrame((f) => (f + d + shown.length) % shown.length);
  const isYoga = exercise?.category === "yoga";
  return (
    <div className="ip-wk-frames">
      {shown.length === 0 && (
        <div className="ip-wk-frames-empty">
          <Dumbbell aria-hidden />
          <span>No demo photo for this movement</span>
          <a className="ip-btn ip-btn-ghost" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(name + " proper form")}`} target="_blank" rel="noopener noreferrer">
            Watch on YouTube
          </a>
        </div>
      )}
      {shown.map((i, pos) => (
        <img
          key={urls[i]}
          src={urls[i]}
          alt={`${name}, ${isYoga ? "pose" : i === 0 ? "start position" : "end position"}`}
          referrerPolicy="no-referrer"
          className={cx(pos !== frame % Math.max(1, shown.length) && "is-off")}
          style={isYoga ? { padding: 16 } : undefined}
          onError={(e) => {
            const fallback = getExerciseImageFallbackUrl(e.currentTarget.src);
            if (fallback) e.currentTarget.src = fallback;
            else setFailed((f) => ({ ...f, [i]: true }));
          }}
        />
      ))}
      {shown.length > 1 && (
        <div className="ip-wk-play">
          <IconButton size="sm" icon={ChevronLeft} label="Previous frame" onClick={() => step(-1)} />
          <IconButton size="sm" icon={playing ? Pause : Play} label={playing ? "Pause demo" : "Play demo"} onClick={() => setPlaying((p) => !p)} />
          <IconButton size="sm" icon={ChevronRight} label="Next frame" onClick={() => step(1)} />
          <span style={{ whiteSpace: "nowrap" }}>{(frame % shown.length) + 1} / {shown.length}</span>
        </div>
      )}
    </div>
  );
}

/** Right panel in a session: demo photos, then (scrolling) the steps and the muscles worked. */
export function FormDemoPanel({
  exercise,
  name,
  position,
  primaryMuscles,
  yourForm,
  headAction,
  steps: ownSteps,
  videoQuery,
  why,
}: {
  /** "Why this exercise, and why these numbers", for a movement from the plan. */
  why?: React.ReactNode;
  exercise?: ExerciseDBItem;
  name: string;
  position: string;
  primaryMuscles: string[];
  /** The "Your form" section: past form checks. */
  yourForm?: React.ReactNode;
  /** A button next to Video in the header, e.g. Form check. */
  headAction?: React.ReactNode;
  /** Steps to show instead of the library's, e.g. a test's. */
  steps?: string[];
  /** A YouTube link to use instead of "<name> proper form". */
  videoQuery?: string;
}) {
  const primary = exercise?.primaryMuscles?.length ? exercise.primaryMuscles : primaryMuscles.filter((m) => m !== "other");
  const secondary = (exercise?.secondaryMuscles ?? []).filter((m) => !primary.includes(m));
  const steps = ownSteps ?? exercise?.instructions ?? [];
  const facts = [
    ["Level", exercise?.level],
    ["Mechanic", exercise?.mechanic],
    ["Force", exercise?.force],
    ["Equipment", exercise?.equipment],
  ].filter(([, v]) => v) as [string, string][];
  const phone = useIsPhone();
  const [tab, setTab] = useState<"steps" | "why" | "muscles" | "form" | "video">("steps");
  const videoUrl = videoQuery ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`;
  const stepsSec = (
    <section className="ip-wk-sec">
      {!phone && <h3>How to do it</h3>}
      {steps.length > 0 ? (
        <ol className="ip-wk-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      ) : (
        <p className="ip-muted" style={{ margin: 0 }}>No step-by-step instructions for this movement.</p>
      )}
    </section>
  );
  const musclesSec = primary.length > 0 ? (
    <section className="ip-wk-sec">
      {!phone && <h3>Muscles worked</h3>}
      <div className="ip-wk-targets">
        <MuscleMap primary={primary} secondary={secondary} label={`Muscles ${name} works`} />
        <div style={{ display: "grid", gap: 12 }}>
          <div className="ip-wk-musc">
            {primary.map((m) => <span key={m} className="is-primary">{formatMuscleName(m)}</span>)}
            {secondary.map((m) => <span key={m} className="is-secondary">{formatMuscleName(m)}</span>)}
          </div>
          {facts.length > 0 && (
            <div className="ip-wk-facts">
              {facts.map(([k, v]) => <StatTile key={k} label={k} value={v} />)}
            </div>
          )}
        </div>
      </div>
    </section>
  ) : (
    <section className="ip-wk-sec"><p className="ip-muted" style={{ margin: 0 }}>No muscle data for this movement.</p></section>
  );

  // Phone: the frames stay on top, then Steps / Muscles / Video tabs underneath.
  if (phone) {
    return (
      <div key={exercise?.id ?? name} className="ip-wk-fade ip-wk-form-ph">
        <div className="ip-wk-vhead">
          <div>
            <span className="ip-label">{position}</span>
            <h2>{name}</h2>
          </div>
          {headAction}
        </div>
        <div className="ip-wk-demo"><DemoFrames exercise={exercise} name={name} /></div>
        <div className="ip-wk-form-tabs">
          <SegmentedControl
            block
            label="Form demo section"
            value={tab}
            onChange={setTab}
            options={[{ value: "steps", label: "Steps" }, ...(why ? [{ value: "why" as const, label: "Why" }] : []), { value: "muscles", label: "Muscles" }, ...(yourForm ? [{ value: "form" as const, label: "Your form" }] : []), { value: "video", label: "Video" }]}
          />
        </div>
        {tab === "steps" && stepsSec}
        {tab === "why" && why && <section className="ip-wk-sec">{why}</section>}
        {tab === "muscles" && musclesSec}
        {tab === "form" && yourForm && <section className="ip-wk-sec">{yourForm}</section>}
        {tab === "video" && (
          <section className="ip-wk-sec">
            <p className="ip-muted" style={{ margin: 0 }}>Watch a few videos of {name} with good form. Opens YouTube in a new tab.</p>
            <a className="ip-btn ip-btn-primary ip-wk-vid" href={videoUrl} target="_blank" rel="noopener noreferrer">
              <Video className="ip-icon ip-icon-sm" aria-hidden />
              Watch on YouTube
            </a>
          </section>
        )}
      </div>
    );
  }

  return (
    <div key={exercise?.id ?? name} className="ip-wk-fade">
      <div className="ip-wk-vhead">
        <div>
          <span className="ip-label">{position}</span>
          <h2>{name}</h2>
        </div>
        <span className="ip-wk-vhead-act">
          <a className="ip-btn ip-btn-sm ip-btn-ghost" href={videoUrl} target="_blank" rel="noopener noreferrer">
            <Video className="ip-icon ip-icon-sm" aria-hidden />
            Video
          </a>
          {headAction}
        </span>
      </div>
      <div className="ip-wk-demo">
        <DemoFrames exercise={exercise} name={name} />
        {(steps.length > 0 || primary.length > 0) && (
          <div className="ip-wk-cue"><ChevronDown aria-hidden />Scroll for steps and muscles</div>
        )}
      </div>
      {why && <section className="ip-wk-sec">{why}</section>}
      {yourForm && <section className="ip-wk-sec">{yourForm}</section>}
      {stepsSec}
      {primary.length > 0 && musclesSec}
    </div>
  );
}
