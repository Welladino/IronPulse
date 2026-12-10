import React, { useEffect, useRef, useState } from "react";
import { Send, Loader2, Trash2, Bot, AlertCircle } from "lucide-react";
import { ChatMessage, UserProfile } from "../types";
import { uid } from "../lib/storage";

interface AiCoachTabProps {
  profile: UserProfile;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
}

const STARTER_PROMPTS = [
  "Warm-up & prehab drills for my active injuries",
  "How should I adjust weights for my current quarter week?",
  "Balance stamina, flexibility, and core work with my lifts",
  "Review my joint comfort log & recovery strategy",
];

export const AiCoachTab: React.FC<AiCoachTabProps> = ({
  profile,
  onUpdateProfile,
}) => {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [profile.chatHistory.length, loading]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: uid("msg"),
      role: "user",
      text: trimmed,
      timestamp: new Date().toISOString(),
    };

    const prevHistory = profile.chatHistory;
    onUpdateProfile((prev) => ({
      ...prev,
      chatHistory: [...prev.chatHistory, userMsg],
    }));
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/ai/coach-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: prevHistory.slice(-10).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          context: {
            profileName: profile.name,
            age: profile.age,
            experienceLevel: profile.experienceLevel,
            goals: profile.goals,
            unit: profile.unit,
            equipment: profile.equipment,
            injuries: profile.injuries,
            quarterPlan: profile.quarterPlan,
            currentRoutine: profile.routineDays,
            recentWorkouts: profile.workoutHistory.slice(0, 10),
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Coach could not reply right now.");
      }

      const modelMsg: ChatMessage = {
        id: uid("msg"),
        role: "model",
        text: data.reply,
        timestamp: new Date().toISOString(),
      };

      onUpdateProfile((prev) => ({
        ...prev,
        chatHistory: [...prev.chatHistory, modelMsg],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to contact AI Coach");
    } finally {
      setLoading(false);
    }
  };

  const handleClearChat = () => {
    onUpdateProfile((prev) => ({ ...prev, chatHistory: [] }));
    setError(null);
  };

  const activeInjuryCount = profile.injuries.filter((i) => i.active).length;

  return (
    <div className="flex flex-col h-[calc(100vh-7.5rem)] min-h-[480px] bg-zinc-900/90 border border-zinc-800/80 rounded-3xl overflow-hidden">
      {/* Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-zinc-800/70 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-white leading-none">
            AI Gym Coach
          </h1>
          <p className="text-xs text-zinc-400 mt-1 truncate">
            {profile.name} (Age {profile.age}) · W{profile.quarterPlan.currentWeek}/12 ·{" "}
            {profile.goals.slice(0, 2).join(", ")}
            {profile.goals.length > 2 ? ` +${profile.goals.length - 2}` : ""} ·{" "}
            {activeInjuryCount} active {activeInjuryCount === 1 ? "injury" : "injuries"}
          </p>
        </div>

        {profile.chatHistory.length > 0 && (
          <button
            type="button"
            onClick={handleClearChat}
            aria-label="Clear chat history"
            className="min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-rose-400 text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
        )}
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {profile.chatHistory.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-lime-400/15 border border-lime-400/30 flex items-center justify-center text-lime-400">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Ask about form, rehab, or 12-week progression
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Your coach knows your age, goals, active injuries, Week {profile.quarterPlan.currentWeek} phase, and recent joint comfort logs.
              </p>
            </div>
            <div className="w-full grid grid-cols-1 gap-2">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-lime-400/50 text-left text-xs sm:text-sm text-zinc-200 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          profile.chatHistory.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-lime-400 text-zinc-950 font-medium"
                    : "bg-zinc-950 border border-zinc-800 text-zinc-100"
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 bg-zinc-950 border border-zinc-800 text-zinc-400 text-sm flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-lime-400" />
              <span>Analyzing your training log...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3 border-t border-zinc-800 bg-zinc-950/60 flex gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your AI coach..."
          className="flex-1 min-h-[48px] px-4 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-40 text-zinc-950 font-bold flex items-center justify-center transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
