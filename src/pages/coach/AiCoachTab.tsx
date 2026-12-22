import { aiCoachChat } from "../../ai/client";
import { coachPlanText } from "../../ai/coachPlan";
import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, Trash2, AlertCircle, Sparkles } from "lucide-react";
import { AiSkillsModal } from "./AiSkills";
import { ChatMessage, UserProfile } from "../../types";
import { uid } from "../../data/storage";
import { athleteNotes } from "../../planning/testDays";
import { Button, CharCount, InfoFacts, InfoSection, PageInfo, RichText, TEXT_MAX } from "../../components/ui";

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
  const [skillsOpen, setSkillsOpen] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const boxRef = useRef<HTMLTextAreaElement | null>(null);

  // Grow the box with what's typed, up to about eight lines.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  // iPhone Safari: the box is pinned to the bottom, and when the keyboard opens the caret is drawn where the box
  // was before it moved, until the first key. Once the keyboard has opened, nudge the box so the caret is redrawn.
  const redrawCaret = () => {
    const el = boxRef.current;
    const vv = window.visualViewport;
    if (!el || !vv) return;
    const fix = () => {
      if (document.activeElement !== el) return;
      el.style.transform = "translateZ(0)";
      requestAnimationFrame(() => {
        el.style.transform = "";
        const { selectionStart: s, selectionEnd: e } = el;
        el.setSelectionRange(s, e);
      });
    };
    const done = () => { vv.removeEventListener("resize", fix); vv.removeEventListener("scroll", fix); };
    vv.addEventListener("resize", fix);
    vv.addEventListener("scroll", fix);
    window.setTimeout(done, 1200);
    window.setTimeout(fix, 450);
  };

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
      const data = await aiCoachChat({
        message: trimmed,
        history: prevHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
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
          athleteNotes: athleteNotes(profile),
          planText: coachPlanText(profile),
        },
      });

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
  const empty = profile.chatHistory.length === 0;

  return (
    <div className="ip-coach">
      <PageInfo eyebrow="AI coach" title="AI gym coach">
        <InfoSection label="What the coach knows">
          <InfoFacts
            items={[
              { label: "Athlete", value: `${profile.name} (Age ${profile.age})` },
              { label: "Week", value: `${profile.quarterPlan.currentWeek} of 12` },
              { label: "Goals", value: profile.goals.length ? profile.goals.slice(0, 2).join(", ") + (profile.goals.length > 2 ? ` +${profile.goals.length - 2}` : "") : "None set" },
              { label: "Injuries", value: `${activeInjuryCount} active` },
            ]}
          />
        </InfoSection>
        <InfoSection label="What this page is for">
          <p>Ask about your training, form, recovery or nutrition. The coach answers with your plan, goals, injuries and gear in mind.</p>
          <p>This is one running chat, saved with your profile. The coach sees your profile, your whole 12-week plan with this week's days, your last 10 workouts and your last 10 messages. Use Clear to start over.</p>
        </InfoSection>
      </PageInfo>

      <div className="ip-coach-feed" aria-live="polite">
        {empty ? (
          <div className="ip-coach-hello">
            <span className="ip-label">AI coach · Week {profile.quarterPlan.currentWeek} of 12</span>
            <h2>What do you want to work on?</h2>
            <p>The coach knows your goals, your plan, your recent sessions{activeInjuryCount ? " and your injuries" : ""}.</p>
            <div className="ip-coach-starters">
              {STARTER_PROMPTS.map((q) => (
                <button key={q} type="button" className="ip-coach-starter" onClick={() => sendMessage(q)}>{q}</button>
              ))}
            </div>
            <button type="button" className="ip-coach-skills" onClick={() => setSkillsOpen(true)}>
              <Sparkles className="ip-icon ip-icon-sm" aria-hidden />
              <span><b>Use ChatGPT, Claude or Gemini too?</b> Add our skills so it can make files IronPulse imports, like your past workouts.</span>
            </button>
          </div>
        ) : (
          <>
            <div className="ip-coach-top">
              <span className="ip-label">AI coach · {profile.chatHistory.length} messages</span>
              <div className="ip-coach-top-acts">
                <Button size="sm" variant="ghost" icon={Sparkles} onClick={() => setSkillsOpen(true)}>Skills for your AI</Button>
                <Button size="sm" variant="danger-ghost" icon={Trash2} onClick={handleClearChat}>Clear</Button>
              </div>
            </div>
            {profile.chatHistory.map((msg) => (
              <div key={msg.id} className={msg.role === "user" ? "ip-coach-msg is-me" : "ip-coach-msg"}>
                {msg.role !== "user" && <span className="ip-coach-who">Coach</span>}
                {msg.role === "user" ? <div className="ip-coach-text">{msg.text}</div> : <RichText className="ip-coach-text" text={msg.text} />}
              </div>
            ))}
          </>
        )}

        {loading && (
          <div className="ip-coach-msg">
            <span className="ip-coach-who">Coach</span>
            <div className="ip-coach-text ip-coach-wait"><Loader2 className="ip-icon ip-icon-sm" aria-hidden />Reading your training log…</div>
          </div>
        )}

        {error && (
          <div className="ip-coach-err" role="alert">
            <AlertCircle className="ip-icon ip-icon-sm" aria-hidden />
            <span>{error}</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      <form
        className="ip-coach-box"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
      >
        <textarea name="coach-message"
          ref={boxRef}
          className="ip-bare"
          rows={1}
          value={input}
          maxLength={TEXT_MAX}
          onChange={(e) => setInput(e.target.value.slice(0, TEXT_MAX))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              sendMessage(input);
            }
          }}
          placeholder="Ask your coach…"
          aria-label="Message the coach"
          onFocus={redrawCaret}
        />
        <div className="ip-coach-box-foot">
          <span>Enter to send · Shift+Enter for a new line</span>
          <CharCount value={input} max={TEXT_MAX} />
          <button type="submit" className="ip-coach-send" disabled={loading || !input.trim()} aria-label="Send message">
            {loading ? <Loader2 className="ip-icon ip-icon-sm" aria-hidden /> : <ArrowUp className="ip-icon ip-icon-sm" aria-hidden />}
          </button>
        </div>
      </form>
      <AiSkillsModal open={skillsOpen} onClose={() => setSkillsOpen(false)} />
    </div>
  );
};
