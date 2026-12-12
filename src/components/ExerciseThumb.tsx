import React, { useState } from "react";
import { Dumbbell } from "lucide-react";
import { ExerciseDBItem } from "../types";
import { getExerciseImageFallbackUrl, getExerciseImageUrl } from "../lib/exerciseDb";

interface ExerciseThumbProps {
  exercise?: ExerciseDBItem;
  name: string;
  sizeClass?: string;
}

export const ExerciseThumb: React.FC<ExerciseThumbProps> = ({
  exercise,
  name,
  sizeClass = "w-14 h-14",
}) => {
  const [failed, setFailed] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const primaryUrl = exercise?.images?.[0] ? getExerciseImageUrl(exercise.images[0]) : null;
  const fallbackUrl = primaryUrl ? getExerciseImageFallbackUrl(primaryUrl) : null;
  const url = useFallback ? fallbackUrl : primaryUrl;

  if (!url || failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--ink-faint)]`}
        aria-hidden="true"
      >
        <Dumbbell className="w-5 h-5" />
      </div>
    );
  }

  const isYoga = exercise?.category === "yoga";

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-xl overflow-hidden border border-[var(--line)] relative bg-white ${isYoga ? "p-1" : ""}`}
    >
      <img
        src={url}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => (!useFallback && fallbackUrl ? setUseFallback(true) : setFailed(true))}
        className={`w-full h-full ${isYoga ? "object-contain" : "object-cover"} object-center`}
      />
    </div>
  );
};
