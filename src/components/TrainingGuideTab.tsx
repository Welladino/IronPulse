import React, { useMemo, useState } from "react";
import { Search, ChevronDown } from "lucide-react";

type GuideCategory = "all" | "methods" | "splits" | "fundamentals";

interface GuideEntry {
  id: string;
  category: Exclude<GuideCategory, "all">;
  categoryLabel: string;
  title: string;
  summary: string;
  quickFacts: string;
  howToSteps: string[];
  bestFor: string;
  caution?: string;
}

const GUIDE_ENTRIES: GuideEntry[] = [
  {
    id: "pnf-stretching",
    category: "methods",
    categoryLabel: "Training Method",
    title: "PNF Stretching (Contract–Relax)",
    summary:
      "Proprioceptive Neuromuscular Facilitation unlocks deeper range of motion faster than passive stretching by briefly contracting the target muscle before relaxing into the stretch.",
    quickFacts: "10s hold + 6s gentle push + 20–30s stretch · 2–3 rounds per side",
    howToSteps: [
      "Ease into a mild, pain-free passive stretch on the target muscle (e.g., hamstring or chest) and hold for 10 seconds.",
      "Without moving the joint, gently contract the stretched muscle at 20–40% effort against a strap, wall, or your own hand for 6 seconds.",
      "Exhale slowly and completely relax the tension for 2 seconds.",
      "Sink smoothly into a deeper range of motion for 20–30 seconds. Repeat 2–3 rounds.",
    ],
    bestFor: "Tight hamstrings, hips, shoulders, and post-workout cooldowns.",
    caution: "Never force to 100% effort or push through sharp joint pain; moderate tension is enough.",
  },
  {
    id: "flexibility-vs-mobility",
    category: "fundamentals",
    categoryLabel: "How to Train",
    title: "Flexibility vs. Mobility (and Yoga Flow)",
    summary:
      "Flexibility is how far a muscle or joint can stretch passively. Mobility is your active strength and control inside that full range of motion.",
    quickFacts: "Passive stretch = Flexibility · Active end-range control = Mobility",
    howToSteps: [
      "Use dynamic mobility drills (arm circles, thoracic rotations, hip CARs) before lifting to lubricate joints without fatiguing muscles.",
      "Use Yoga Flow & Breathwork on dedicated recovery days to coordinate nasal breathing (4s inhale / 6s exhale) with long muscle lines.",
      "Use PNF or static stretching after training or at the end of a workout when muscles are warm.",
    ],
    bestFor: "Desk stiffness, squat depth, overhead shoulder comfort, and longevity.",
  },
  {
    id: "arnold-split",
    category: "splits",
    categoryLabel: "Workout Split",
    title: "Arnold Split (Chest & Back · Shoulders & Arms · Legs)",
    summary:
      "Popularized by Arnold Schwarzenegger, this 6-day split pairs opposing (antagonist) upper-body muscles together and trains legs separately so every major muscle group gets hit twice a week.",
    quickFacts: "6 days/week · Antagonist supersets · High volume",
    howToSteps: [
      "Day 1 & 4 — Chest & Back: Alternate bench/incline presses with rows/pulldowns so one muscle rests while the opposite works.",
      "Day 2 & 5 — Shoulders & Arms: Overhead presses, lateral raises, biceps curls, and triceps extensions in one focused upper session.",
      "Day 3 & 6 — Legs & Core: Squats, hinges, leg presses, curls, calves, and core bracing, followed by Day 7 rest or light mobility.",
    ],
    bestFor: "Intermediate to advanced lifters wanting extra arm/shoulder focus and high training frequency.",
    caution: "Demanding on joints and recovery—if sleep or joint comfort dips, switch to Upper/Lower or add a mid-week rest day.",
  },
  {
    id: "stamina-cardio",
    category: "fundamentals",
    categoryLabel: "How to Train",
    title: "Stamina & Cardio (Zone 2 Base vs. HIIT)",
    summary:
      "Stamina is built on two complementary engines: a steady aerobic base (Zone 2) that speeds recovery between sets, and high-intensity intervals (HIIT) that push peak work capacity.",
    quickFacts: "Zone 2: 25–45 min conversational · HIIT: 10–20 min intervals",
    howToSteps: [
      "Zone 2 (Aerobic Base): Keep heart rate around 60–70% max—you should be able to speak in short sentences without gasping. Builds endurance and capillary recovery.",
      "HIIT / Conditioning Circuits: Alternate 20–40s hard effort (sled, rower, assault bike, kettlebell swings) with 40–80s easy recovery for 6–10 rounds.",
      "Keep heavy leg lifting and max-effort HIIT separated when possible, or put short finishers after lifting rather than exhausting legs right before squats.",
    ],
    bestFor: "Heart health, fat loss, better work capacity between heavy sets, and athletic endurance.",
  },
  {
    id: "ppl-split",
    category: "splits",
    categoryLabel: "Workout Split",
    title: "Push / Pull / Legs (PPL)",
    summary:
      "Groups movements by mechanical pattern so pressing, pulling, and lower-body muscles get clean focus and predictable recovery windows.",
    quickFacts: "3 to 6 days/week · Clean movement synergy · Very adaptable",
    howToSteps: [
      "Push: Chest, front/side delts, triceps (presses, dips, lateral raises, pushdowns).",
      "Pull: Lats, upper back, rear delts, biceps (pulldowns, rows, face pulls, curls).",
      "Legs: Quads, hamstrings, glutes, calves, and core stability.",
    ],
    bestFor: "Strength and hypertrophy lifters who enjoy structured 3-day or 6-day rotations.",
  },
  {
    id: "upper-lower-fullbody",
    category: "splits",
    categoryLabel: "Workout Split",
    title: "Full Body & Upper / Lower Splits",
    summary:
      "Full Body hits all major patterns 2–3 times weekly in fewer gym visits; Upper / Lower splits work into 4 balanced sessions with plenty of rest days.",
    quickFacts: "Full Body: 2–3 days/wk · Upper / Lower: 4 days/wk",
    howToSteps: [
      "Full Body (2–3 days): Pick 1 squat/hinge, 1 horizontal/vertical push, 1 pull, plus 1–2 core or mobility finishers per workout.",
      "Upper / Lower (4 days): Alternate Upper A, Lower A, rest, Upper B, Lower B—easy to pair with dedicated Yoga or Stamina days.",
    ],
    bestFor: "Busy schedules, beginners, gradual 12-week quarter starts, and multi-track athletes.",
  },
  {
    id: "slow-eccentric-isometric",
    category: "methods",
    categoryLabel: "Training Method",
    title: "Slow Eccentric & Isometric Tempo",
    summary:
      "Controlling the lowering phase (3–4 seconds down) and pausing briefly at the hardest point removes momentum, builds tendon resilience, and spares sore joints.",
    quickFacts: "3–1–1 tempo · Lower injury risk · Great mind–muscle control",
    howToSteps: [
      "Lower the weight smoothly for a full 3-second count (eccentric phase).",
      "Pause for 1–2 seconds at the stretched or bottom position without bouncing.",
      "Drive up cleanly under control for 1 second without locking joints aggressively.",
    ],
    bestFor: "Rehabbing tender shoulders/knees, hypertrophy with lighter loads, and mastering technique.",
  },
  {
    id: "supersets-drop-plyo",
    category: "methods",
    categoryLabel: "Training Method",
    title: "Supersets, Drop Sets & Plyometrics",
    summary:
      "Intensity and density techniques let you pack more work into less time or recruit fast-twitch muscle fibers—best used selectively.",
    quickFacts: "Supersets save time · Drop sets finish isolation · Plyos train power",
    howToSteps: [
      "Supersets (A1/A2): Pair non-competing muscles (e.g., Dumbbell Row + Push-Up) with 30–45s between movements.",
      "Drop Sets: Only on the final set of safe isolation exercises (curls, lateral raises, cable pushdowns)—reach near failure, drop weight 20–30%, and do 6–8 extra clean reps.",
      "Plyometrics & Power: Do explosive jumps, throws, or light speed work early in the session right after warm-up while your nervous system is fresh.",
    ],
    bestFor: "Time-crunched workouts, breaking hypertrophy plateaus, and athletic explosiveness.",
    caution: "Avoid drop sets on heavy spinal compounds like barbell squats or deadlifts.",
  },
  {
    id: "how-to-train-overload",
    category: "fundamentals",
    categoryLabel: "How to Train",
    title: "Progressive Overload, RPE & Deload Weeks",
    summary:
      "Muscles and stamina adapt when demand rises gradually over weeks—not from maxing out every single workout.",
    quickFacts: "RPE 7–9 working sets · Track reps & weight · Deload Weeks 11–12",
    howToSteps: [
      "Order every workout smartly: Rehab/Warm-up first -> Heavy Compounds -> Targeted Isolation -> Core/Stamina -> Flexibility cooldown.",
      "Aim for RPE 7–8.5 (leaving 1–3 clean reps in reserve) on most sets. Once you hit the top of your target rep range cleanly across all sets, add a small increment of weight next week.",
      "Respect Dual Rest Timers: rest longer between heavy sets (90–180s) so performance stays high, and use transition rest to set up the next station.",
      "Take Deload Weeks (Phase 4 in the 12-week calendar) seriously—cutting 1 set and easing intensity lets tendons and your nervous system rebound stronger.",
    ],
    bestFor: "Consistent long-term strength and physique progress without burnout.",
  },
];

const CATEGORY_TABS: { id: GuideCategory; label: string }[] = [
  { id: "all", label: "All Topics" },
  { id: "methods", label: "Methods & PNF" },
  { id: "splits", label: "Workout Splits" },
  { id: "fundamentals", label: "How to Train" },
];

export const TrainingGuideTab: React.FC = () => {
  const [category, setCategory] = useState<GuideCategory>("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string>("pnf-stretching");

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GUIDE_ENTRIES.filter((entry) => {
      if (category !== "all" && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.bestFor.toLowerCase().includes(q) ||
        entry.howToSteps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  return (
    <div className="space-y-7">
      {/* Header */}
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
          Training Guide
        </h1>
        <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
          Clear breakdowns of PNF stretching, flexibility vs. mobility, the Arnold Split, stamina & cardio zones, and how to structure your sessions.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-lime-400 text-zinc-950 border-lime-400"
                    : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search PNF, Arnold, Zone 2..."
            className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
          />
        </div>
      </div>

      {/* Guide List */}
      {filteredEntries.length === 0 ? (
        <div className="py-12 text-center text-sm text-zinc-500 border border-dashed border-zinc-800 rounded-3xl">
          No topics match &ldquo;{query}&rdquo;. Try clearing your search.
        </div>
      ) : (
        <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl divide-y divide-zinc-800/70">
          {filteredEntries.map((entry) => {
            const isOpen = expandedId === entry.id || query.trim().length > 0;
            return (
              <article key={entry.id} className="p-5 sm:p-6">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedId((prev) => (prev === entry.id ? "" : entry.id))
                  }
                  aria-expanded={isOpen}
                  className="w-full text-left flex items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="text-xs font-medium text-lime-400">
                      {entry.categoryLabel} · {entry.quickFacts}
                    </div>
                    <h2 className="text-lg sm:text-xl font-semibold text-white">
                      {entry.title}
                    </h2>
                    <p className="text-sm text-zinc-400 leading-relaxed max-w-3xl">
                      {entry.summary}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-zinc-500 shrink-0 mt-1 transition-transform ${
                      isOpen ? "rotate-180 text-lime-400" : ""
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="mt-5 pt-4 border-t border-zinc-800/70 space-y-4 max-w-3xl">
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-zinc-300">
                        How to Apply It
                      </h3>
                      <ol className="space-y-2 text-sm text-zinc-300">
                        {entry.howToSteps.map((step, i) => (
                          <li key={i} className="leading-relaxed">
                            <span className="font-mono-num text-lime-400 mr-2">
                              {i + 1}.
                            </span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="text-xs text-zinc-400 space-y-1">
                      <div>
                        <span className="font-semibold text-zinc-200">Best for:</span>{" "}
                        {entry.bestFor}
                      </div>
                      {entry.caution && (
                        <div className="text-amber-300/90">
                          <span className="font-semibold">Watch out:</span>{" "}
                          {entry.caution}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
