import React, { useMemo, useState } from "react";
import { X, Search, Plus, Info } from "lucide-react";
import { EquipmentOption, ExerciseDBItem } from "../types";
import { filterExercisesByUserEquipment, formatMuscleName } from "../lib/exerciseDb";
import { ExerciseThumb } from "./ExerciseThumb";

interface ExercisePickerModalProps {
  isOpen: boolean;
  exercises: ExerciseDBItem[];
  userEquipment: EquipmentOption[];
  onClose: () => void;
  onSelect: (ex: ExerciseDBItem) => void;
  onOpenDemo: (ex: ExerciseDBItem) => void;
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  isOpen,
  exercises,
  userEquipment,
  onClose,
  onSelect,
  onOpenDemo,
}) => {
  const [query, setQuery] = useState("");
  const [onlyMyGear, setOnlyMyGear] = useState(true);
  const [limit, setLimit] = useState(30);

  const filtered = useMemo(() => {
    const base = onlyMyGear
      ? filterExercisesByUserEquipment(exercises, userEquipment)
      : exercises;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q)) ||
        (ex.equipment ?? "body only").toLowerCase().includes(q)
    );
  }, [exercises, onlyMyGear, userEquipment, query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between shrink-0">
          <h2 id="picker-modal-title" className="font-display text-2xl font-bold text-white">
            Add Exercise
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exercise picker"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-zinc-800 flex gap-2 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(30);
              }}
              placeholder="Search exercises..."
              autoFocus
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyMyGear((v) => !v)}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 ${
              onlyMyGear
                ? "bg-lime-400/15 border-lime-400/50 text-lime-300"
                : "bg-zinc-950 border-zinc-800 text-zinc-400"
            }`}
          >
            {onlyMyGear ? "My Gear" : "All"}
          </button>
        </div>

        <div className="overflow-y-auto flex-1 divide-y divide-zinc-800/80 px-4">
          {filtered.slice(0, limit).map((ex) => (
            <div key={ex.id} className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <ExerciseThumb exercise={ex} name={ex.name} sizeClass="w-11 h-11" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{ex.name}</div>
                  <div className="text-xs text-zinc-400 truncate">
                    {ex.primaryMuscles.map(formatMuscleName).join(", ")} ·{" "}
                    {ex.equipment ? formatMuscleName(ex.equipment) : "Bodyweight"}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenDemo(ex)}
                  aria-label={`Demo ${ex.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-lime-400"
                >
                  <Info className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(ex);
                    onClose();
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
            </div>
          ))}

          {filtered.length > limit && (
            <div className="py-3">
              <button
                type="button"
                onClick={() => setLimit((l) => l + 30)}
                className="w-full min-h-[44px] rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-medium text-zinc-300"
              >
                Load More ({filtered.length - limit} left)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
