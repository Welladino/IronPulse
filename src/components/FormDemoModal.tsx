import React, { useEffect, useState } from "react";
import { X, Play, Pause, RotateCw, Dumbbell, AlertCircle, ExternalLink } from "lucide-react";
import { ExerciseDBItem } from "../types";
import { formatMuscleName, getExerciseImageUrl } from "../lib/exerciseDb";

interface FormDemoModalProps {
  exercise: ExerciseDBItem | null;
  onClose: () => void;
}

export const FormDemoModal: React.FC<FormDemoModalProps> = ({ exercise, onClose }) => {
  const [frameIndex, setFrameIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [imgFailed, setImgFailed] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!exercise) return;
    setFrameIndex(0);
    setImgFailed({});
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setIsPlaying(!prefersReduced);
  }, [exercise]);

  useEffect(() => {
    if (!exercise || !isPlaying) return;
    const totalImages = exercise.images?.length ?? 0;
    if (totalImages < 2) return;

    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev === 0 ? 1 : 0));
    }, 900);

    return () => window.clearInterval(timer);
  }, [exercise, isPlaying]);

  useEffect(() => {
    if (!exercise) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [exercise, onClose]);

  if (!exercise) return null;

  const images = exercise.images ?? [];
  const activeImgPath = images[frameIndex] ?? images[0];
  const activeUrl = getExerciseImageUrl(activeImgPath);
  const hasMultiple = images.length > 1;
  const currentFailed = !activeUrl || imgFailed[frameIndex];
  const isYoga = exercise.category === "yoga";
  const videoSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exercise.name} ${isYoga ? "yoga pose guide" : "exercise form tutorial"}`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="form-demo-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-zinc-700" />
        </div>

        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-zinc-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="form-demo-title"
              className="font-display text-2xl font-bold tracking-tight text-white leading-tight text-balance"
            >
              {exercise.name}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              <span>{exercise.primaryMuscles.map(formatMuscleName).join(", ")}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{exercise.equipment ? formatMuscleName(exercise.equipment) : "Bodyweight"}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="capitalize">{exercise.level}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form demo"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">
          {/* Animated 0.jpg <-> 1.jpg Frame Viewer (or Yoga Pose Diagram) */}
          <div
            className={`relative rounded-2xl overflow-hidden border border-zinc-800 aspect-[4/3] ${
              isYoga ? "bg-zinc-100" : "bg-zinc-950"
            }`}
          >
            {currentFailed ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-zinc-500 p-6 text-center bg-zinc-950">
                <Dumbbell className="w-10 h-10 text-zinc-600" />
                <p className="text-sm font-medium text-zinc-400">
                  Exercise demonstration image unavailable offline
                </p>
              </div>
            ) : (
              <img
                src={activeUrl}
                alt={`${exercise.name} — ${isYoga ? "Pose alignment" : frameIndex === 0 ? "Start position" : "End position"}`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImgFailed((prev) => ({ ...prev, [frameIndex]: true }))
                }
                className={`w-full h-full object-contain ${isYoga ? "p-4 bg-zinc-100" : "bg-zinc-950"}`}
              />
            )}

            {/* Contrast Scrim & Frame Controls */}
            <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex items-center justify-between gap-2">
              <div className="text-xs font-medium text-zinc-200 flex items-center gap-2">
                <span className="font-mono-num text-lime-400">
                  {isYoga ? "YOGA ASANA" : frameIndex === 0 ? "01 / START" : "02 / END"}
                </span>
                {hasMultiple && (
                  <span className="text-zinc-400">
                    {isPlaying ? "Auto-looping (0.9s)" : "Paused"}
                  </span>
                )}
              </div>

              {hasMultiple && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setFrameIndex((prev) => (prev === 0 ? 1 : 0));
                    }}
                    className="min-h-[40px] px-3 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-zinc-100 text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Flip
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="min-h-[40px] px-3 rounded-lg bg-lime-400 text-zinc-950 hover:bg-lime-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Play
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Target Muscles */}
          <div className="grid grid-cols-2 gap-4 py-3 border-y border-zinc-800/80 text-sm">
            <div>
              <div className="text-xs text-zinc-400 mb-1">Primary Muscles</div>
              <div className="font-medium text-zinc-100">
                {exercise.primaryMuscles.length
                  ? exercise.primaryMuscles.map(formatMuscleName).join(", ")
                  : "General"}
              </div>
            </div>
            <div>
              <div className="text-xs text-zinc-400 mb-1">Secondary Muscles</div>
              <div className="font-medium text-zinc-300">
                {exercise.secondaryMuscles.length
                  ? exercise.secondaryMuscles.map(formatMuscleName).join(", ")
                  : "None"}
              </div>
            </div>
          </div>

          {/* Step-by-Step Instructions */}
          <div>
            <h3 className="text-sm font-semibold text-zinc-200 mb-3">
              Form Instructions
            </h3>
            {exercise.instructions?.length ? (
              <ol className="space-y-3">
                {exercise.instructions.map((step, idx) => (
                  <li key={idx} className="flex gap-3 text-sm text-zinc-300 leading-relaxed">
                    <span className="font-mono-num text-xs font-bold text-lime-400 pt-0.5 shrink-0 w-5">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="flex items-center gap-2 text-sm text-zinc-400">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>No step-by-step instructions provided for this movement.</span>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer with Video Search & Close */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-900 flex items-center gap-2.5 shrink-0">
          <a
            href={videoSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-12 px-4 rounded-xl bg-zinc-950 border border-zinc-700 hover:border-lime-400 text-lime-300 font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            Watch Video Demo
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-12 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-sm transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
