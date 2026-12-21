/* MuscleMap. Styles: ./MuscleMap.css, loaded through src/styles/ui.css. */
import React, { useMemo, useRef, useState } from "react";
import { BODY_BACK, BODY_FRONT, BODY_OUTLINES, BODY_VIEWBOX } from "../../../training/bodyMap";
import { cx } from "../utils";

/** Exercise database muscle names -> body map parts. Some database muscles share a part. */
const SLUG_FOR: Record<string, string> = {
  abdominals: "abs",
  abductors: "gluteal",
  adductors: "adductors",
  biceps: "biceps",
  calves: "calves",
  chest: "chest",
  forearms: "forearm",
  glutes: "gluteal",
  hamstrings: "hamstring",
  lats: "upper-back",
  "lower back": "lower-back",
  "middle back": "upper-back",
  neck: "neck",
  quadriceps: "quadriceps",
  shoulders: "deltoids",
  traps: "trapezius",
  triceps: "triceps",
};

const PART_LABEL: Record<string, string> = {
  abs: "Abs",
  adductors: "Adductors",
  biceps: "Biceps",
  calves: "Calves",
  chest: "Chest",
  deltoids: "Shoulders",
  forearm: "Forearms",
  gluteal: "Glutes",
  hamstring: "Hamstrings",
  "lower-back": "Lower back",
  neck: "Neck",
  obliques: "Obliques",
  quadriceps: "Quads",
  tibialis: "Shins",
  trapezius: "Traps",
  triceps: "Triceps",
  "upper-back": "Upper back & lats",
};

export function muscleToPart(muscle: string): string | undefined {
  return SLUG_FOR[muscle.toLowerCase()];
}

/**
 * Front and back body side by side. Primary muscles fill volt, secondary fill blue,
 * the rest stay quiet. Hover a muscle for its name and, when given, its set count.
 */
export type MuscleRecovery = "ready" | "recover" | "tired";
const RECOVERY_RANK: Record<MuscleRecovery, number> = { ready: 0, recover: 1, tired: 2 };

export function MuscleMap({
  primary = [],
  secondary = [],
  counts,
  recovery,
  outline = [],
  notes,
  className,
  label = "Muscles worked, front and back",
}: {
  primary?: string[];
  secondary?: string[];
  /** Sets per database muscle name, shown in the hover label. */
  counts?: Record<string, number>;
  /** Colour muscles by recovery instead of by focus (database muscle name -> state). */
  recovery?: Record<string, MuscleRecovery>;
  /** Database muscles to draw a dark outline around, e.g. the ones a day targets. */
  outline?: string[];
  /** Extra hover text per database muscle, e.g. "trained 2 days ago". */
  notes?: Record<string, string>;
  className?: string;
  label?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ part: string; x: number; y: number } | null>(null);

  const { recoveryParts, outlineParts, partNotes } = useMemo(() => {
    const r: Record<string, MuscleRecovery> = {};
    Object.entries(recovery ?? {}).forEach(([m, st]) => {
      const part = muscleToPart(m);
      if (part && (!r[part] || RECOVERY_RANK[st] > RECOVERY_RANK[r[part]])) r[part] = st;
    });
    const n: Record<string, string> = {};
    Object.entries(notes ?? {}).forEach(([m, t]) => {
      const part = muscleToPart(m);
      if (part && !n[part]) n[part] = t;
    });
    return { recoveryParts: r, outlineParts: new Set(outline.map(muscleToPart).filter(Boolean) as string[]), partNotes: n };
  }, [recovery, outline, notes]);

  const { primaryParts, secondaryParts, partCounts } = useMemo(() => {
    const p = new Set(primary.map(muscleToPart).filter(Boolean) as string[]);
    const s = new Set((secondary.map(muscleToPart).filter(Boolean) as string[]).filter((x) => !p.has(x)));
    const c: Record<string, number> = {};
    Object.entries(counts ?? {}).forEach(([m, n]) => {
      const part = muscleToPart(m);
      if (part) c[part] = (c[part] ?? 0) + n;
    });
    return { primaryParts: p, secondaryParts: s, partCounts: c };
  }, [primary, secondary, counts]);

  const draw = (parts: typeof BODY_FRONT) =>
    parts.flatMap((part) => {
      const isMuscle = part.slug in PART_LABEL;
      const cls = cx(
        isMuscle ? "ip-mm-muscle" : part.slug === "hair" ? "ip-mm-hair" : "ip-mm-body",
        !recovery && primaryParts.has(part.slug) && "is-primary",
        !recovery && secondaryParts.has(part.slug) && "is-secondary",
        recovery && recoveryParts[part.slug] && `is-${recoveryParts[part.slug]}`,
        outlineParts.has(part.slug) && "is-outlined",
      );
      return part.paths.map((d, i) => <path key={`${part.slug}-${i}`} d={d} className={cls} data-part={isMuscle ? part.slug : undefined} />);
    });

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const part = (e.target as Element).getAttribute("data-part");
    const box = wrapRef.current?.getBoundingClientRect();
    if (!part || !box) return setTip(null);
    setTip({ part, x: e.clientX - box.left, y: e.clientY - box.top });
  };

  return (
    <div ref={wrapRef} className={cx("ip-mm", className)}>
      <svg
        viewBox={`0 0 ${BODY_VIEWBOX.width} ${BODY_VIEWBOX.height}`}
        role="img"
        aria-label={label}
        onMouseMove={onMove}
        onMouseLeave={() => setTip(null)}
      >
        <g className="ip-mm-fill">
          {draw(BODY_FRONT)}
          {draw(BODY_BACK)}
        </g>
        <g className="ip-mm-outline">
          {BODY_OUTLINES.map((d) => <path key={d.slice(0, 24)} d={d} vectorEffect="non-scaling-stroke" />)}
        </g>
      </svg>
      <div className="ip-mm-views ip-label" aria-hidden="true"><span>Front</span><span>Back</span></div>
      {tip && (
        <span className="ip-mm-tip" style={{ left: tip.x, top: tip.y }}>
          {PART_LABEL[tip.part]}
          {partCounts[tip.part] ? ` · ${partCounts[tip.part]} sets` : ""}
          {partNotes[tip.part] ? ` · ${partNotes[tip.part]}` : ""}
        </span>
      )}
    </div>
  );
}

/** Colour key for the map: focus colours by default, recovery colours with `recovery`. */
export function MuscleLegend({ recovery, outlineLabel }: { recovery?: boolean; outlineLabel?: string }) {
  return (
    <div className="ip-mm-legend">
      {recovery ? (
        <>
          <span><i className="is-ready" />Ready</span>
          <span><i className="is-recover" />Recovering</span>
          <span><i className="is-tired" />Tired</span>
        </>
      ) : (
        <>
          <span><i className="is-primary" />Main focus</span>
          <span><i className="is-secondary" />Also works</span>
          <span><i />Rest</span>
        </>
      )}
      {outlineLabel && <span><i className="is-outlined" />{outlineLabel}</span>}
    </div>
  );
}
