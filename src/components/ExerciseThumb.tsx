import React, { useState } from "react";
import { Dumbbell } from "lucide-react";
import { ExerciseDBItem } from "../types";
import { getExerciseImageUrl } from "../lib/exerciseDb";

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
  const url = exercise?.images?.[0] ? getExerciseImageUrl(exercise.images[0]) : null;

  if (!url || failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-xl bg-zinc-800/80 border border-zinc-700/60 flex items-center justify-center text-zinc-500`}
        aria-hidden="true"
      >
        <Dumbbell className="w-5 h-5" />
      </div>
    );
  }

  const isYoga = exercise?.category === "yoga";

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-xl overflow-hidden border border-zinc-800 relative ${
        isYoga ? "bg-zinc-100 p-1" : "bg-zinc-900"
      }`}
    >
      <img
        src={url}
        alt={name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full ${isYoga ? "object-contain" : "object-cover"} object-center`}
      />
    </div>
  );
};
