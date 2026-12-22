/* Progress → History: recent workouts, five to a page. Each opens in a pop-up (a sheet on phones) to edit or delete. */
import { Button, Modal, Pagination, Select, usePagination } from "../../components/ui";
import { useCallback, useState } from "react";
import { ChevronRight, Trash2, Edit3, Check } from "lucide-react";
import { JointComfort, LoggedWorkout, UserProfile } from "../../types";
import { calculateVolume } from "../../data/storage";
import { setText } from "../../training/timedSets";

const comfortColor = (comfort: string) =>
  comfort === "Pain-Free" ? "text-lime-400" : comfort === "Mild Tightness" ? "text-amber-300" : "text-rose-400";

const COMFORT_OPTIONS: JointComfort[] = ["Pain-Free", "Mild Tightness", "Flared Up"];

export function HistorySection({ profile, onUpdateProfile, hidden }: {
  profile: UserProfile;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  hidden: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const history = profile.workoutHistory;
  const workouts = usePagination(history, 5);
  const openWorkout = history.find((w) => w.id === expandedId) ?? null;
  const closeWorkout = useCallback(() => { setExpandedId(null); setEditingId(null); }, []);

  const handleDeleteWorkout = (id: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: prev.workoutHistory.filter((w) => w.id !== id),
    }));
  };

  const handleEditSet = (
    workoutId: string,
    exUid: string,
    setId: string,
    field: "weight" | "reps",
    value: number
  ) => {
    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: prev.workoutHistory.map((w) => {
        if (w.id !== workoutId) return w;
        const nextEx = w.exercises.map((ex) => {
          if (ex.uid !== exUid) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) =>
              s.id === setId ? { ...s, [field]: Math.max(0, value) } : s
            ),
          };
        });
        return {
          ...w,
          exercises: nextEx,
          totalVolume: calculateVolume({ exercises: nextEx }),
        };
      }),
    }));
  };

  const handleEditWorkoutMeta = (
    workoutId: string,
    patch: Partial<Pick<LoggedWorkout, "dayName" | "jointComfort" | "weekNumber">>
  ) => {
    onUpdateProfile((prev) => ({
      ...prev,
      workoutHistory: prev.workoutHistory.map((w) =>
        w.id === workoutId ? { ...w, ...patch } : w
      ),
    }));
  };

  return (
    <section hidden={hidden} className="ip-progress-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Recent Workout History</h2>
        <span aria-live="polite" className="text-xs font-mono-num text-zinc-400">
          {workouts.pages > 1 ? `${workouts.start}–${workouts.end} of ${history.length}` : `${history.length} total`}
        </span>
      </div>

      {history.length === 0 ? (
        <div className="py-6 text-center text-sm text-zinc-500">
          No logged workouts yet.
        </div>
      ) : (
        <div className="divide-y divide-zinc-800">
          {workouts.items.map((w: LoggedWorkout) => {
            const comfort = w.jointComfort ?? "Pain-Free";
            return (
              <div key={w.id} className="py-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => { setEditingId(null); setExpandedId(w.id); }}
                  aria-haspopup="dialog"
                  className="flex-1 min-w-0 min-h-[44px] text-left flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white text-sm sm:text-base truncate">
                      {w.dayName}
                    </div>
                    <div className="text-xs text-zinc-400 font-mono-num mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      <span>{w.date.slice(0, 10)}</span>
                      <span>· W{w.weekNumber ?? 1}</span>
                      <span>· {w.durationMinutes} min</span>
                      {w.source === "watch" && <span>· Logged on Watch</span>}
                      <span>· {w.totalVolume.toLocaleString()} {profile.unit}</span>
                      <span className={`font-sans font-medium ${comfortColor(comfort)}`}>
                        · {comfort}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteWorkout(w.id)}
                  aria-label="Delete workout"
                  className="ip-btn ip-iconbtn ip-btn-danger-ghost"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <Pagination label="Workout history pages" page={workouts.page} pages={workouts.pages}
        onChange={(page) => {
          if (page === workouts.page) return;
          setEditingId(null);
          setExpandedId(null);
          workouts.setPage(page);
        }} />

      {/* One workout: a pop-up page on desktop, a sheet that slides up on phones. */}
      <Modal
        open={!!openWorkout}
        onClose={closeWorkout}
        size="lg"
        eyebrow={openWorkout ? `${openWorkout.date.slice(0, 10)} · Week ${openWorkout.weekNumber ?? 1} · ${openWorkout.durationMinutes} min` : undefined}
        title={openWorkout?.dayName ?? ""}
        footer={openWorkout && (
          <>
            <Button variant="danger-ghost" icon={Trash2} onClick={() => { handleDeleteWorkout(openWorkout.id); closeWorkout(); }}>Delete</Button>
            <span style={{ flex: 1 }} />
            {editingId === openWorkout.id
              ? <Button variant="primary" icon={Check} onClick={() => setEditingId(null)}>Done</Button>
              : <Button icon={Edit3} onClick={() => setEditingId(openWorkout.id)}>Edit</Button>}
          </>
        )}
      >
        {openWorkout && (() => {
          const w = openWorkout;
          const isEditing = editingId === w.id;
          const comfort = w.jointComfort ?? "Pain-Free";
          return (
            <div className="space-y-3">
      {isEditing && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-zinc-500 mb-1">
              Session Title
            </label>
            <input name="session-name"
              type="text"
              value={w.dayName}
              onChange={(e) =>
                handleEditWorkoutMeta(w.id, { dayName: e.target.value })
              }
              className="w-full min-h-[40px] px-3 rounded-lg bg-zinc-900 border border-zinc-800 text-sm text-white focus:outline-none focus:border-lime-400"
            />
          </div>
          <Select
            label="Quarter week"
            block
            value={String(w.weekNumber ?? 1)}
            onChange={(v) => handleEditWorkoutMeta(w.id, { weekNumber: Number(v) })}
            options={Array.from({ length: 12 }, (_, idx) => ({ value: String(idx + 1), label: `Week ${idx + 1}` }))}
          />
          <Select
            label="Joint comfort"
            block
            value={comfort}
            onChange={(v) => handleEditWorkoutMeta(w.id, { jointComfort: v })}
            options={COMFORT_OPTIONS.map((opt) => ({ value: opt, label: opt }))}
          />
        </div>
      )}

      {w.exercises.map((ex) => (
        <div key={ex.uid} className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <span>{ex.exerciseName}</span>
            {ex.block && (
              <span className="text-[11px] font-normal text-zinc-500">
                · {ex.block}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {ex.sets.map((s, idx) =>
              isEditing ? (
                <div
                  key={s.id}
                  className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1"
                >
                  <span className="text-[11px] text-zinc-500 font-mono-num">
                    #{idx + 1}
                  </span>
                  <input name="set-weight"
                    type="number"
                    step="0.5"
                    value={s.weight}
                    onChange={(e) =>
                      handleEditSet(
                        w.id,
                        ex.uid,
                        s.id,
                        "weight",
                        Number(e.target.value)
                      )
                    }
                    className="w-14 bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 font-mono-num text-xs text-white text-center"
                  />
                  <span className="text-xs text-zinc-500">×</span>
                  <input name="set-reps"
                    type="number"
                    value={s.reps}
                    onChange={(e) =>
                      handleEditSet(
                        w.id,
                        ex.uid,
                        s.id,
                        "reps",
                        Number(e.target.value)
                      )
                    }
                    className="w-11 bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 font-mono-num text-xs text-white text-center"
                  />
                </div>
              ) : (
                <span
                  key={s.id}
                  className="text-xs font-mono-num text-zinc-400"
                >
                  {s.seconds ? setText(s, profile.unit) : <>{s.weight}{profile.unit}×{s.reps}</>}
                  {idx < ex.sets.length - 1 ? " ·" : ""}
                </span>
              )
            )}
          </div>
        </div>
      ))}
            </div>
          );
        })()}
      </Modal>
    </section>
  );
}
