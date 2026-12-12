import React from "react";
import { ExternalLink } from "lucide-react";
import { ExerciseDBItem } from "../types";
import { formatMuscleName } from "../lib/exerciseDb";
import { Button, Modal, MuscleMap } from "./ui";
import { DemoFrames } from "./Workout/panels";

interface FormDemoModalProps {
  exercise: ExerciseDBItem | null;
  onClose: () => void;
}

/** Form demo for any movement: looping photos, steps, and the muscles it works. */
export const FormDemoModal: React.FC<FormDemoModalProps> = ({ exercise, onClose }) => {
  if (!exercise) return null;
  const isYoga = exercise.category === "yoga";
  const videoSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${exercise.name} ${isYoga ? "yoga pose guide" : "exercise form tutorial"}`
  )}`;
  const primary = exercise.primaryMuscles;
  const secondary = exercise.secondaryMuscles.filter((m) => !primary.includes(m));

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={exercise.name}
      eyebrow={[
        primary.map(formatMuscleName).join(", "),
        exercise.equipment ? formatMuscleName(exercise.equipment) : "Bodyweight",
        exercise.level,
      ].filter(Boolean).join(" · ")}
      footer={
        <>
          <a className="ip-btn ip-btn-ghost" href={videoSearchUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="ip-icon ip-icon-sm" aria-hidden />
            YouTube video samples
          </a>
          <Button variant="primary" onClick={onClose}>Done</Button>
        </>
      }
    >
      <div className="ip-demo-media"><DemoFrames exercise={exercise} name={exercise.name} /></div>

      <section className="ip-modal-sec">
        <h3 className="ip-modal-h">How to do it</h3>
        {exercise.instructions?.length ? (
          <ol className="ip-wk-steps">{exercise.instructions.map((step, i) => <li key={i}>{step}</li>)}</ol>
        ) : (
          <p className="ip-modal-lede">No step-by-step instructions for this movement.</p>
        )}
      </section>

      {primary.length > 0 && (
        <section className="ip-modal-sec">
          <h3 className="ip-modal-h">Muscles worked</h3>
          <div className="ip-wk-targets">
            <MuscleMap primary={primary} secondary={secondary} label={`Muscles ${exercise.name} works`} />
            <div className="ip-wk-musc">
              {primary.map((m) => <span key={m} className="is-primary">{formatMuscleName(m)}</span>)}
              {secondary.map((m) => <span key={m} className="is-secondary">{formatMuscleName(m)}</span>)}
            </div>
          </div>
        </section>
      )}
    </Modal>
  );
};
