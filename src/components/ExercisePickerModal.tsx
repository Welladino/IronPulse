import React, { useMemo, useState } from "react";
import { Info, Plus, Search } from "lucide-react";
import { EquipmentOption, ExerciseDBItem } from "../types";
import { filterExercisesByUserEquipment } from "../catalogue/equipment";
import { formatMuscleName } from "../catalogue/load";
import { ExerciseThumb } from "./ExerciseThumb";
import { Button, Chip, IconButton, Modal, TextField, useToast } from "./ui";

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
}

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
}) => {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [onlyMyGear, setOnlyMyGear] = useState(true);
  const [limit, setLimit] = useState(30);

  const filtered = useMemo(() => {
    const base = onlyMyGear ? filterExercisesByUserEquipment(exercises, userEquipment) : exercises;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q)) ||
        (ex.equipment ?? "body only").toLowerCase().includes(q)
    );
  }, [exercises, onlyMyGear, userEquipment, query]);

  return (
    <Modal open={isOpen} onClose={onClose} title={title} eyebrow={`${filtered.length} movements`} size={stayOpen ? "lg" : "md"}>
      <div className="ip-modal-tools">
        <TextField
          icon={Search}
          label="Search movements"
          hideLabel
          placeholder="Search by name, muscle or gear"
          value={query}
          onChange={(v) => { setQuery(v); setLimit(30); }}
        />
        <div className="ip-chiprow">
          <Chip selected={onlyMyGear} onClick={() => setOnlyMyGear(true)}>My gear</Chip>
          <Chip selected={!onlyMyGear} onClick={() => setOnlyMyGear(false)}>All gear</Chip>
        </div>
      </div>

      <div className="ip-pick-list">
        {filtered.slice(0, limit).map((ex) => (
          <div key={ex.id} className="ip-pick">
            <ExerciseThumb exercise={ex} name={ex.name} sizeClass="w-11 h-11" />
            <div className="ip-pick-main">
              <b>{ex.name}</b>
              <span>
                {ex.primaryMuscles.map(formatMuscleName).join(", ")} · {ex.equipment ? formatMuscleName(ex.equipment) : "Bodyweight"}
              </span>
            </div>
            <IconButton size="sm" variant="ghost" icon={Info} label={`Form demo for ${ex.name}`} onClick={() => onOpenDemo(ex)} />
            <Button
              size="sm"
              variant="primary"
              icon={Plus}
              onClick={() => {
                onSelect(ex);
                toast({
                  title: `${verb} ${ex.name}`,
                  body: targetLabel && verb !== "Swapped in" ? `to ${targetLabel}` : undefined,
                  action: onUndo ? { label: "Undo", onClick: onUndo } : undefined,
                });
                if (!stayOpen) onClose();
              }}
            >
              {verb === "Swapped in" ? "Swap in" : targetLabel && stayOpen ? `Add to ${targetLabel}` : "Add"}
            </Button>
          </div>
        ))}
        {filtered.length === 0 && <p className="ip-pick-empty">No movements match. Try another word, or switch to All gear.</p>}
      </div>

      {filtered.length > limit && (
        <Button variant="ghost" block onClick={() => setLimit((l) => l + 30)}>
          Show more ({filtered.length - limit} left)
        </Button>
      )}
    </Modal>
  );
};
