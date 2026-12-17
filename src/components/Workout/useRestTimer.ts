/* The rest timer between sets: counts down once a second and beeps at zero. Used by the Workout page. */
import { useEffect, useState } from "react";

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // ignore audio restrictions
  }
}

export function useRestTimer() {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [label, setLabel] = useState("Rest Timer");
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(90);

  useEffect(() => {
    if (!running || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      setRunning(false);
      playBeep();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          setRunning(false);
          playBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, secondsLeft]);

  return {
    secondsLeft,
    label,
    total,
    /** Start a rest of this many seconds, e.g. "Set Rest" or "Next Exercise Rest". */
    start: (seconds: number, nextLabel = "Set Rest") => {
      setLabel(nextLabel);
      setTotal(seconds);
      setSecondsLeft(seconds);
      setRunning(true);
    },
    /** Add time to the rest that's running. */
    add: (seconds: number) => {
      setSecondsLeft((s) => (s ?? 0) + seconds);
      setTotal((t) => t + seconds);
      setRunning(true);
    },
    stop: () => {
      setRunning(false);
      setSecondsLeft(null);
    },
  };
}
