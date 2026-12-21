/* The "AI log" tool on the Workout page: type what you did, the AI reads it into sets and ticks them off. */
import React, { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { aiParseLog } from "../../ai/client";
import type { ActiveSession, ExerciseDBItem, UserProfile } from "../../types";
import { getCandidateExercisesForAI } from "../../catalogue/candidates";
import { Button } from "../../components/ui";
import { withLoggedEntries } from "./sessionEdits";

export function AiLogSheet({ session, profile, exercises, exerciseMap, onUpdate }: {
  session: ActiveSession;
  profile: UserProfile;
  exercises: ExerciseDBItem[];
  exerciseMap: Map<string, ExerciseDBItem>;
  onUpdate: (updater: (sess: ActiveSession) => ActiveSession) => void;
}) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    setFeedback(null);
    try {
      const data = await aiParseLog({
        text: text.trim(),
        unit: profile.unit,
        activeExercises: session.exercises.map((ex) => ({ id: ex.exerciseId, name: ex.exerciseName, setCount: ex.sets.length })),
        candidateExercises: getCandidateExercisesForAI(exercises, profile.equipment),
      });
      if (data.entries.length === 0) {
        throw new Error("No sets detected. Try e.g. 'Did 3x10 incline dumbbell press at 22.5kg'.");
      }
      onUpdate((sess) => withLoggedEntries(sess, data.entries, { exerciseMap, exercises, goals: profile.goals }));
      setFeedback({ type: "ok", text: data.summary || "Logged and checked off your sets." });
      setText("");
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Failed to parse note" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <p>Type what you did and it fills in the sets for you.</p>
      <form className="ip-wk-field" onSubmit={submit}>
        <input name="log-text"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='e.g. "Did 3x10 incline dumbbell press at 22.5kg"'
          aria-label="Describe the sets you did"
        />
        <Button type="submit" variant="primary" icon={loading ? Loader2 : Send} disabled={loading || !text.trim()}>
          {loading ? "Logging…" : "Log"}
        </Button>
      </form>
      {feedback && (
        <span className={feedback.type === "ok" ? "ip-wk-msg" : "ip-wk-msg is-err"} role="status">
          {feedback.text}
        </span>
      )}
    </>
  );
}
