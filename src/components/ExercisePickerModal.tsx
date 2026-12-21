/* The exercise Library and the Add movement / Swap pickers: a nearly full-screen pop-up with filters in a column on
 * the left (search, then gear, muscle, type and level, each starting closed) and the movements in a table. On
 * phones the filters sit on top and the table shows only the picture, name and buttons. */
import React, { useMemo, useState } from "react";
import { Info, Plus, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { EquipmentOption, ExerciseDBItem, MuscleFocus } from "../types";
import { filterExercisesByUserEquipment } from "../catalogue/equipment";
import { formatMuscleName } from "../catalogue/load";
import { FOUNDATIONAL_STABILITY_MUSCLES, MUSCLES, muscleLabel, muscleUse, type Muscle } from "../catalogue/muscles";
import { exerciseTags, type MovementFamily } from "../catalogue/tags";
import { priorityMuscles } from "../planning/coverage";
import { useIsPhone } from "../hooks/useIsPhone";
import { ExerciseThumb } from "./ExerciseThumb";
import { BottomSheet, Button, IconButton, Modal, TextField, cx, useToast } from "./ui";

interface ExercisePickerModalProps {
  isOpen: boolean;
  exercises: ExerciseDBItem[];
  userEquipment: EquipmentOption[];
  onClose: () => void;
  onSelect: (ex: ExerciseDBItem) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
  /** Pop-up title; "Add movement" by default. */
  title?: string;
  /** Where movements go, for the button and the confirmation, e.g. "D1". */
  targetLabel?: string;
  /** First word of the confirmation, "Added" by default. */
  verb?: string;
  /** Keep the pop-up open after adding, to add several (the Library). */
  stayOpen?: boolean;
  /** Takes back the last add, offered as Undo on the confirmation. */
  onUndo?: () => void;
  /** The athlete's muscle focus, for the "My muscle focus" filter (planning/coverage.ts focusOf). */
  focus?: MuscleFocus;
}

/** Kinds of movement, for the Type filter and column. */
const TYPES: { value: string; label: string; families: MovementFamily[] }[] = [
  { value: "strength", label: "Strength", families: ["squat", "lunge", "hinge", "h-push", "v-push", "h-pull", "v-pull", "olympic", "carry", "isolation"] },
  { value: "core", label: "Core", families: ["core"] },
  { value: "cardio", label: "Cardio and power", families: ["cardio", "plyo"] },
  { value: "mobility", label: "Mobility and stretching", families: ["mobility", "stretch", "smr"] },
];
const FAMILY_LABEL: Record<MovementFamily, string> = {
  squat: "Squat", lunge: "Lunge", hinge: "Hinge", "h-push": "Push", "v-push": "Overhead push", "h-pull": "Row", "v-pull": "Pull-down",
  olympic: "Olympic lift", carry: "Carry", core: "Core", isolation: "Isolation", plyo: "Power", cardio: "Cardio", mobility: "Mobility",
  stretch: "Stretch", smr: "Foam roll",
};
const PAGE = 50;
const LEVELS = ["beginner", "intermediate", "expert"];

/** A filter that opens and closes, showing its current choice when closed. */
function Section({ title, value, children }: { title: string; value: string; children: React.ReactNode }) {
  return (
    <details className="ip-lib-sec">
      <summary><span className="ip-lib-h">{title}</span><span className="ip-lib-val">{value}</span></summary>
      <div className="ip-lib-opts" role="radiogroup" aria-label={title}>{children}</div>
    </details>
  );
}

/** Every word must appear somewhere: the name, the library's muscles, our finer muscle names, or the gear. */
function searchText(ex: ExerciseDBItem): string {
  const use = muscleUse(ex);
  return [ex.name, ...ex.primaryMuscles, ...(ex.secondaryMuscles ?? []), ...[...use.direct, ...use.indirect].map((m) => muscleLabel(m as Muscle)), ex.equipment ?? "body only bodyweight"]
    .join(" ").toLowerCase();
}

const gearOf = (ex: ExerciseDBItem) => (ex.equipment ? formatMuscleName(ex.equipment) : "Bodyweight");

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  isOpen,
  exercises,
  userEquipment,
  onClose,
  onSelect,
  onOpenDemo,
  title = "Add movement",
  targetLabel,
  stayOpen,
  onUndo,
  verb = "Added",
  focus,
}) => {
  const toast = useToast();
  const phone = useIsPhone();
  const [query, setQuery] = useState("");
  const [gear, setGear] = useState("mine");
  const [muscle, setMuscle] = useState("all");
  const [type, setType] = useState("all");
  const [level, setLevel] = useState("all");
  const [limit, setLimit] = useState(PAGE);
  const [sheet, setSheet] = useState(false);
  const reset = () => setLimit(PAGE);

  // The muscles in the athlete's focus: the picked ones and the emphasised half, plus the stabilisers when that's on.
  const focusMuscles = useMemo<Muscle[]>(() => (focus ? [...new Set([...(priorityMuscles(focus) as Muscle[]), ...(focus.stability ? FOUNDATIONAL_STABILITY_MUSCLES : [])])] : []), [focus]);
  const text = useMemo(() => new Map(exercises.map((ex) => [ex.id, searchText(ex)])), [exercises]);
  // Every kind of gear in the library, most common first.
  const gearKinds = useMemo(() => {
    const n = new Map<string, number>();
    for (const ex of exercises) n.set(ex.equipment ?? "body only", (n.get(ex.equipment ?? "body only") ?? 0) + 1);
    return [...n].sort((x, y) => y[1] - x[1]).map(([g]) => g);
  }, [exercises]);

  const filtered = useMemo(() => {
    let list = gear === "mine" ? filterExercisesByUserEquipment(exercises, userEquipment) : gear === "all" ? exercises : exercises.filter((ex) => (ex.equipment ?? "body only") === gear);
    if (muscle !== "all") list = list.filter((ex) => muscleUse(ex).direct.includes(muscle as Muscle));
    if (type !== "all") {
      const families = TYPES.find((t) => t.value === type)?.families ?? [];
      list = list.filter((ex) => families.includes(exerciseTags(ex).family));
    }
    if (level !== "all") list = list.filter((ex) => (ex.level ?? "").toLowerCase() === level);
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? list.filter((ex) => words.every((w) => text.get(ex.id)?.includes(w))) : list;
  }, [exercises, gear, userEquipment, query, muscle, type, level, text]);

  const changed = query || gear !== "mine" || muscle !== "all" || type !== "all" || level !== "all";
  const clear = () => { setQuery(""); setGear("mine"); setMuscle("all"); setType("all"); setLevel("all"); reset(); };
  const add = (ex: ExerciseDBItem) => {
    onSelect(ex);
    toast({
      title: `${verb} ${ex.name}`,
      body: targetLabel && verb !== "Swapped in" ? `to ${targetLabel}` : undefined,
      action: onUndo ? { label: "Undo", onClick: onUndo } : undefined,
    });
    if (!stayOpen) onClose();
  };
  const addLabel = verb === "Swapped in" ? "Swap in" : targetLabel && stayOpen ? `Add to ${targetLabel}` : "Add";

  const radio = (on: boolean, label: React.ReactNode, onClick: () => void, key: string) => (
    <button key={key} type="button" role="radio" aria-checked={on} className={cx("ip-lib-opt", on && "is-on")} onClick={() => { onClick(); reset(); }}>{label}</button>
  );

  const searchBox = <TextField icon={Search} label="Search movements" hideLabel placeholder="Search by name, muscle or gear" value={query} onChange={(v) => { setQuery(v); reset(); }} />;
  const active = [gear !== "mine", muscle !== "all", type !== "all", level !== "all"].filter(Boolean).length;
  const filters = (
    <>
      <Section title="Gear" value={gear === "mine" ? "My gear" : gear === "all" ? "All gear" : gear === "body only" ? "Bodyweight" : formatMuscleName(gear)}>
        {radio(gear === "mine", "My gear", () => setGear("mine"), "mine")}
        {radio(gear === "all", "All gear", () => setGear("all"), "all")}
        <span className="ip-lib-sub">One kind</span>
        {gearKinds.map((g) => radio(gear === g, g === "body only" ? "Bodyweight" : formatMuscleName(g), () => setGear(g), g))}
      </Section>

      <Section title="Muscle" value={muscle === "all" ? "All muscles" : muscleLabel(muscle as Muscle)}>
        {radio(muscle === "all", "All muscles", () => setMuscle("all"), "all")}
        {[...focusMuscles, ...MUSCLES.map((m) => m.id as Muscle).filter((m) => !focusMuscles.includes(m))].map((m) =>
          radio(muscle === m, focusMuscles.includes(m) ? <span className="ip-lib-opt-row">{muscleLabel(m)}<small className="ip-lib-tag">Focus</small></span> : muscleLabel(m), () => setMuscle(m), m))}
      </Section>

      <Section title="Type" value={TYPES.find((t) => t.value === type)?.label ?? "All types"}>
        {radio(type === "all", "All types", () => setType("all"), "all")}
        {TYPES.map((t) => radio(type === t.value, t.label, () => setType(t.value), t.value))}
      </Section>

      <Section title="Level" value={level === "all" ? "All levels" : formatMuscleName(level)}>
        {radio(level === "all", "All levels", () => setLevel("all"), "all")}
        {LEVELS.map((l) => radio(level === l, formatMuscleName(l), () => setLevel(l), l))}
      </Section>
    </>
  );

  return (
    <Modal open={isOpen} onClose={onClose} title={title} eyebrow={`${filtered.length} of ${exercises.length} movements`} size="full" className="ip-lib">
      <div className="ip-lib-layout">
        {phone ? (
          <div className="ip-lib-phonebar">
            {searchBox}
            <Button variant={active ? "primary" : "secondary"} icon={SlidersHorizontal} onClick={() => setSheet(true)}>{active ? `Filters · ${active}` : "Filters"}</Button>
          </div>
        ) : (
          <aside className="ip-lib-filters" aria-label="Filters">
            {searchBox}
            {filters}
            {changed && <Button variant="ghost" size="sm" icon={RotateCcw} onClick={clear}>Clear filters</Button>}
          </aside>
        )}

        <div className="ip-lib-main">
          {filtered.length === 0 ? (
            <p className="ip-pick-empty">No movements match. Try another word or clear a filter.</p>
          ) : (
            <table className="ip-lib-table">
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Picture</span></th>
                  <th scope="col">Name</th>
                  <th scope="col" className="ip-lib-wide">Main muscles</th>
                  <th scope="col" className="ip-lib-wide">Also works</th>
                  <th scope="col" className="ip-lib-wide">Gear</th>
                  <th scope="col" className="ip-lib-wide">Type</th>
                  <th scope="col" className="ip-lib-wide">Level</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, limit).map((ex) => {
                  const use = muscleUse(ex);
                  const main = use.direct.length ? use.direct.map((m) => muscleLabel(m as Muscle)) : ex.primaryMuscles.map(formatMuscleName);
                  const also = use.indirect.map((m) => muscleLabel(m as Muscle));
                  return (
                    <tr key={ex.id}>
                      <td className="ip-lib-pic"><ExerciseThumb exercise={ex} name={ex.name} sizeClass="w-11 h-11" /></td>
                      <td className="ip-lib-name">
                        <b>{ex.name}</b>
                        <span className="ip-lib-narrow">{main.join(", ")} · {gearOf(ex)}</span>
                      </td>
                      <td className="ip-lib-wide">{main.join(", ")}</td>
                      <td className="ip-lib-wide ip-lib-faint">{also.join(", ") || "–"}</td>
                      <td className="ip-lib-wide">{gearOf(ex)}</td>
                      <td className="ip-lib-wide">{FAMILY_LABEL[exerciseTags(ex).family]}</td>
                      <td className="ip-lib-wide">{ex.level ? formatMuscleName(ex.level) : "–"}</td>
                      <td className="ip-lib-act">
                        <IconButton size="sm" variant="ghost" icon={Info} label={`Form demo for ${ex.name}`} onClick={() => onOpenDemo(ex)} />
                        <Button size="sm" variant="primary" icon={Plus} onClick={() => add(ex)}>{addLabel}</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {filtered.length > limit && (
            <Button variant="ghost" block onClick={() => setLimit((l) => l + PAGE)}>Show more ({filtered.length - limit} left)</Button>
          )}
        </div>
      </div>
      {phone && (
        <BottomSheet
          open={sheet}
          onClose={() => setSheet(false)}
          foot={<>
            <Button variant="ghost" onClick={clear} disabled={!changed}>Clear all</Button>
            <Button variant="primary" onClick={() => setSheet(false)}>Show {filtered.length}</Button>
          </>}
        >
          <div className="ip-lib-sheet">{filters}</div>
        </BottomSheet>
      )}
    </Modal>
  );
};
