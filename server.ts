import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.NODE_ENV === "production" ? Number(process.env.PORT) || 3000 : 3000;
const MODEL_NAME = "gemini-4-hydrogen";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : "Unknown AI service error";
  if (message.includes("GEMINI_API_KEY")) {
    return { status: 400, message };
  }
  if (message.includes("403") || message.includes("PERMISSION_DENIED") || message.includes("API_KEY_INVALID")) {
    return { status: 403, message: "Gemini API key invalid or missing permission. Check Settings > Secrets." };
  }
  if (message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
    return { status: 429, message: "AI quota exceeded. Please wait a moment and try again." };
  }
  return { status: 500, message };
}

interface CandidateExercise {
  id: string;
  name: string;
  primaryMuscles: string[];
  equipment: string | null;
  level: string;
  category?: string;
  mechanic?: string | null;
  block?: string;
}

interface InjuryInput {
  area: string;
  severity: string;
  notes: string;
  active: boolean;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "3mb" }));

  // 1. Generate 12-Week Quarterly Periodized Routine
  app.post("/api/ai/generate-routine", async (req, res) => {
    try {
      const {
        age = 30,
        experienceLevel = "Intermediate",
        injuries = [],
        equipment = [],
        goals = ["Hypertrophy"],
        daysPerWeek = 4,
        splitStyles = ["Upper / Lower", "Push / Pull / Legs"],
        splitProgressionMode = "gradual",
        trainingMethods = ["Traditional Straight Sets", "PNF Stretching (Contract-Relax)"],
        tracks = [],
        targetPhaseSplit = "",
        candidateExercises = [],
        includeRehabWarmup = true,
        includeCoreStamina = true,
        includeFlexibility = true,
      } = req.body ?? {};

      if (!Array.isArray(candidateExercises) || candidateExercises.length === 0) {
        return res.status(400).json({ error: "No candidate exercises available for the selected equipment." });
      }

      const activeInjuries = (injuries as InjuryInput[]).filter((i) => i.active);
      const compactCatalog = (candidateExercises as CandidateExercise[])
        .slice(0, 380)
        .map(
          (ex) =>
            `${ex.id} | ${ex.name} | ${ex.block ?? ex.category ?? "strength"} | ${ex.primaryMuscles.join(",")} | ${ex.equipment ?? "body only"}`
        )
        .join("\n");

      const enabledTracks = Array.isArray(tracks)
        ? tracks.filter((t: { enabled?: boolean }) => t?.enabled)
        : [];

      const totalTrackDays = enabledTracks
        .filter((t: { scheduleMode?: string }) => t.scheduleMode === "dedicated_days")
        .reduce((acc: number, t: { daysPerWeek?: number }) => acc + (Number(t.daysPerWeek) || 1), 0);

      const effectiveDays = enabledTracks.length > 0 && totalTrackDays > 0
        ? Math.max(2, Math.min(7, totalTrackDays))
        : daysPerWeek;

      const allTrackSplits = enabledTracks.flatMap((t: { splitStyles?: string[] }) => t.splitStyles || []);
      const allTrackMethods = enabledTracks.flatMap((t: { trainingMethods?: string[] }) => t.trainingMethods || []);

      const selectedSplitsText =
        allTrackSplits.length > 0
          ? Array.from(new Set(allTrackSplits)).join(", ")
          : Array.isArray(splitStyles) && splitStyles.length > 0
          ? splitStyles.join(", ")
          : "Upper / Lower, Push / Pull / Legs";

      const selectedMethodsText =
        allTrackMethods.length > 0
          ? Array.from(new Set(allTrackMethods)).join(", ")
          : Array.isArray(trainingMethods) && trainingMethods.length > 0
          ? trainingMethods.join(", ")
          : "Traditional Straight Sets";

      const tracksSummary = enabledTracks.length
        ? enabledTracks
            .map(
              (t: {
                name: string;
                type: string;
                scheduleMode: string;
                daysPerWeek: number;
                goals?: string[];
                splitStyles?: string[];
                trainingMethods?: string[];
                notes?: string;
              }) =>
                `- Track "${t.name}" (${t.type}): ${
                  t.scheduleMode === "dedicated_days"
                    ? `${t.daysPerWeek} dedicated day(s)/week`
                    : "Integrate as Daily Warm-Up / Cooldown / Finisher inside training days"
                } | Goals: ${(t.goals || []).join(", ")} | Splits: ${(t.splitStyles || []).join(", ") || "N/A"} | Techniques: ${(t.trainingMethods || []).join(", ") || "Standard"}${t.notes ? ` | Notes: ${t.notes}` : ""}`
            )
            .join("\n")
        : "Single combined track using athlete goals.";

      const progressionRule =
        splitProgressionMode === "gradual"
          ? `GRADUAL ROLLOUT MODE: Do NOT throw everything in at once. Start Phase 1 (Weeks 1-3) with the gentlest/most foundational of the selected splits (e.g. Full Body or Mobility/Upper-Lower), then gradually introduce the higher-volume or specialized splits (${selectedSplitsText}) across Phase 2 (Weeks 4-7) and Phase 3 (Weeks 8-10), and taper into Phase 4 (Weeks 11-12) Deload & Recovery. For the "days" array, build the ${targetPhaseSplit ? `split for "${targetPhaseSplit}"` : "Phase 1 foundation routine blending all active tracks"}.`
          : `IMMEDIATE ROLLOUT MODE: Apply all selected track splits (${selectedSplitsText}) right away from Week 1 across Phases 1-3 (with Phase 4 as Deload).`;

      const pnfIncluded = selectedMethodsText.toLowerCase().includes("pnf");
      const yogaIncluded =
        selectedMethodsText.toLowerCase().includes("yoga") ||
        enabledTracks.some((t: { type?: string }) => (t.type || "").toLowerCase().includes("yoga"));
      const eccentricIncluded = selectedMethodsText.toLowerCase().includes("eccentric");
      const supersetIncluded = selectedMethodsText.toLowerCase().includes("superset");
      const plyoIncluded = selectedMethodsText.toLowerCase().includes("plyometric");
      const dropSetIncluded = selectedMethodsText.toLowerCase().includes("drop");
      const hiitIncluded = selectedMethodsText.toLowerCase().includes("hiit");

      const prompt = `Design a full 12-week (1-quarter) periodized training program with ${effectiveDays} weekly training days combining ALL active Training Tracks below into one unified weekly routine.

ATHLETE PROFILE:
- Age: ${age} years old (factor joint recovery, warm-up thoroughness, and axial/plyometric load safety appropriate for age ${age})
- Experience Level: ${experienceLevel}
- Overall Goals: ${Array.isArray(goals) && goals.length ? goals.join(", ") : "Hypertrophy"}
- Rollout Strategy: ${progressionRule}
- Available Equipment: ${Array.isArray(equipment) && equipment.length ? equipment.join(", ") : "Full Gym"}
- Active Injuries to STRICTLY avoid aggravating:
${activeInjuries.length ? activeInjuries.map((i) => `- ${i.area} (${i.severity}): ${i.notes}`).join("\n") : "None"}

ACTIVE TRAINING TRACKS TO COMBINE IN THE WEEK:
${tracksSummary}

TRAINING METHOD RULES:
${yogaIncluded ? "- Yoga & Mobility: Use real Yoga poses (block: 'Yoga', category: 'yoga') from the catalog on Yoga/Flexibility days or cooldowns with breath-hold targets (e.g. '45s / 5 breaths')." : ""}
${pnfIncluded ? "- PNF Stretching (Contract-Relax): For Flexibility / Rehab stretches, prescribe contract-relax protocol in targetReps/notes (e.g., targetReps: '2x (6s contract + 20s stretch)' and notes explaining isometric push then deep exhale stretch)." : ""}
${eccentricIncluded ? "- Slow Eccentric & Isometric: Add 3-1-1 tempo or 2s pause notes on key lifts for joint/tendon resilience." : ""}
${supersetIncluded ? "- Supersets & Circuits: Pair complementary exercises (e.g. A1/A2 in notes) with shorter restSeconds (30-45s) between paired movements and normal transitionRestSeconds." : ""}
${plyoIncluded ? "- Plyometrics & Power: Include explosive/power drills early after warm-up when fresh (respecting age & knee/back injuries)." : ""}
${dropSetIncluded ? "- Drop Sets & Finishers: Note a controlled drop set on the final set of safe isolation exercises." : ""}
${hiitIncluded ? "- HIIT & Zone 2 Cardio: Include Stamina & Cardio intervals or aerobic finishers with clear work:rest cues." : ""}

PROGRAM STRUCTURE REQUIREMENTS:
1. Define 4 sequential phases covering Weeks 1 through 12 (startWeek/endWeek contiguous 1..12, e.g. 1-3, 4-7, 8-10, 11-12 deload). Include "splitName" for each phase showing how the split evolves.
2. Allocate the ${effectiveDays} weekly days cleanly across the dedicated-day tracks (and weave daily_addon tracks into warm-ups or finishers). Name each day clearly with its track focus (e.g., "Day 1: Upper Strength & Prehab", "Day 4: Yoga & PNF Mobility", "Day 5: Stamina & Core").
3. Pick EVERY exercise strictly from the Exercise Catalog below using its EXACT "id" and "name". Never invent exercises or modify IDs.
4. Order exercises in each day logically using "block":
   ${includeRehabWarmup ? "- Start with 1 Rehab & Mobility drill (especially for active injuries or age-appropriate joint prep)." : ""}
   - Next: Main Compound lifts (or Plyometrics/Power if selected), followed by Targeted Isolation lifts.
   ${includeCoreStamina ? "- Include Core or Stamina & Cardio work matching the active tracks." : ""}
   ${includeFlexibility || yogaIncluded ? "- End lifting days with Flexibility/PNF or populate Yoga days with Yoga poses." : ""}
5. Set TWO distinct rest intervals in seconds for every exercise:
   - restSeconds: rest between sets of this exercise (e.g. 120-180s for heavy Compound, 60-90s for Targeted Isolation, 20-45s for Core/Stamina/Flexibility/Yoga).
   - transitionRestSeconds: rest after finishing the last set before transitioning to the NEXT exercise.

EXERCISE CATALOG (format: id | name | block | primaryMuscles | equipment):
${compactCatalog}`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            "You are an expert strength, conditioning, yoga, PNF mobility, and sports rehabilitation coach. Return valid structured JSON matching the schema using exact exercise IDs and names from the catalog.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              quarterTitle: { type: Type.STRING },
              routineSummary: {
                type: Type.STRING,
                description: "2-sentence overview explaining how the quarter combines all active training tracks, rollout pacing, yoga/PNF, age, and injuries.",
              },
              phases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    startWeek: { type: Type.INTEGER },
                    endWeek: { type: Type.INTEGER },
                    splitName: { type: Type.STRING, description: "Split style active in this phase, e.g., Full Body + Yoga or Push / Pull / Legs + Stamina" },
                    focus: { type: Type.STRING },
                    intensityGuidance: { type: Type.STRING },
                    setsDelta: { type: Type.INTEGER, description: "0 for baseline, 1 for volume peak, -1 for deload" },
                    restMultiplier: { type: Type.NUMBER, description: "e.g. 1.0 baseline, 1.15 peak, 0.85 deload" },
                  },
                  required: ["name", "startWeek", "endWeek", "splitName", "focus", "intensityGuidance", "setsDelta", "restMultiplier"],
                },
              },
              days: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayName: { type: Type.STRING, description: "e.g., Day 1: Upper Strength & Prehab or Day 4: Yoga & PNF Flow" },
                    focus: { type: Type.STRING },
                    exercises: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          exerciseId: { type: Type.STRING },
                          exerciseName: { type: Type.STRING },
                          block: {
                            type: Type.STRING,
                            description: "One of: Rehab & Mobility, Compound, Targeted Isolation, Core, Stamina & Cardio, Flexibility, Yoga",
                          },
                          targetSets: { type: Type.INTEGER },
                          targetReps: { type: Type.STRING },
                          restSeconds: { type: Type.INTEGER },
                          transitionRestSeconds: { type: Type.INTEGER },
                          notes: { type: Type.STRING },
                        },
                        required: [
                          "exerciseId",
                          "exerciseName",
                          "block",
                          "targetSets",
                          "targetReps",
                          "restSeconds",
                          "transitionRestSeconds",
                        ],
                      },
                    },
                  },
                  required: ["dayName", "focus", "exercises"],
                },
              },
            },
            required: ["quarterTitle", "routineSummary", "phases", "days"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 2. Machine / Bench Taken — Safe Swap Suggestions
  app.post("/api/ai/swap-exercise", async (req, res) => {
    try {
      const {
        currentExercise,
        reason = "Equipment taken",
        age = 30,
        goals = ["Hypertrophy"],
        injuries = [],
        equipment = [],
        excludedEquipmentToday = [],
        completedExerciseNames = [],
        candidateExercises = [],
      } = req.body ?? {};

      if (!currentExercise || !Array.isArray(candidateExercises) || candidateExercises.length === 0) {
        return res.status(400).json({ error: "Missing current exercise or candidate catalog." });
      }

      const activeInjuries = (injuries as InjuryInput[]).filter((i) => i.active);
      const compactCatalog = (candidateExercises as CandidateExercise[])
        .slice(0, 260)
        .map(
          (ex) =>
            `${ex.id} | ${ex.name} | ${ex.block ?? ex.category ?? "strength"} | ${ex.primaryMuscles.join(",")} | ${ex.equipment ?? "body only"}`
        )
        .join("\n");

      const prompt = `The user (Age ${age}, Goals: ${(goals || []).join(", ")}) needs to swap out: "${currentExercise.name}" (Block: ${currentExercise.block || "Strength"}, Primary muscles: ${(currentExercise.primaryMuscles || []).join(", ")}, Equipment: ${currentExercise.equipment || "body only"}).
Swap Reason: ${reason}
Available Equipment: ${Array.isArray(equipment) && equipment.length ? equipment.join(", ") : "Full Gym"}
Temporarily Unavailable Equipment Today (MUST NOT require these): ${Array.isArray(excludedEquipmentToday) && excludedEquipmentToday.length ? excludedEquipmentToday.join(", ") : "None"}
Already Completed / In Workout Today (avoid duplicates): ${completedExerciseNames.join(", ") || "None"}
Active Injuries to STRICTLY protect:
${activeInjuries.length ? activeInjuries.map((i) => `- ${i.area} (${i.severity}): ${i.notes}`).join("\n") : "None"}

Pick EXACTLY 3 safe substitute exercises from the catalog below that hit the same primary muscles / training role while strictly avoiding the swap reason, unavailable equipment today, and active injuries. Use EXACT id and name from the catalog.

CATALOG (id | name | block | primaryMuscles | equipment):
${compactCatalog}`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            "You are a sports physical therapist and strength coach at the gym. Suggest 3 safe, practical exercise swaps from the exact catalog provided with crisp 1-sentence explanations.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              substitutes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    exerciseId: { type: Type.STRING },
                    exerciseName: { type: Type.STRING },
                    explanation: { type: Type.STRING, description: "1-sentence explanation why this swap works safely." },
                  },
                  required: ["exerciseId", "exerciseName", "explanation"],
                },
              },
            },
            required: ["substitutes"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 3. Natural-Language Quick Workout Log Parser
  app.post("/api/ai/parse-log", async (req, res) => {
    try {
      const { text = "", activeExercises = [], candidateExercises = [], unit = "kg" } = req.body ?? {};
      if (!String(text).trim()) {
        return res.status(400).json({ error: "Please enter what you lifted." });
      }

      const activeList = (activeExercises as { id: string; name: string; setCount: number }[])
        .map((e) => `${e.id} | ${e.name} (current sets: ${e.setCount})`)
        .join("\n");

      const fallbackCatalog = (candidateExercises as CandidateExercise[])
        .slice(0, 200)
        .map((e) => `${e.id} | ${e.name}`)
        .join("\n");

      const prompt = `User typed this workout log note: "${text}"
Default weight unit: ${unit}

First try to match the exercise(s) to the ACTIVE WORKOUT EXERCISES below. If the user logged an exercise not in the active workout, match it to the GENERAL CATALOG below using the exact id and name.
If the user specifies e.g. "3x10 at 22.5kg", generate 3 set objects each with weight: 22.5 and reps: 10. If they specify "100kg x 5, 5, 4", generate 3 set objects with those reps. If bodyweight / no weight given, use weight: 0.

ACTIVE WORKOUT EXERCISES (id | name):
${activeList || "None"}

GENERAL CATALOG (id | name):
${fallbackCatalog}`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            "Parse natural-language gym set logs into structured exercise matches and sets. Always prefer matching an exercise from ACTIVE WORKOUT EXERCISES if it refers to the same movement.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              entries: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    exerciseId: { type: Type.STRING },
                    exerciseName: { type: Type.STRING },
                    sets: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          weight: { type: Type.NUMBER },
                          reps: { type: Type.INTEGER },
                          rpe: { type: Type.NUMBER },
                        },
                        required: ["weight", "reps"],
                      },
                    },
                  },
                  required: ["exerciseId", "exerciseName", "sets"],
                },
              },
            },
            required: ["summary", "entries"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 4. Persistent Context-Aware AI Coach Chat
  app.post("/api/ai/coach-chat", async (req, res) => {
    try {
      const { message = "", history = [], context = {} } = req.body ?? {};
      if (!String(message).trim()) {
        return res.status(400).json({ error: "Message cannot be empty." });
      }

      const {
        profileName = "Athlete",
        age = 30,
        experienceLevel = "Intermediate",
        goals = ["Hypertrophy"],
        unit = "kg",
        equipment = [],
        injuries = [],
        quarterPlan = null,
        currentRoutine = [],
        recentWorkouts = [],
      } = context;

      const activeInjuries = (injuries as InjuryInput[]).filter((i) => i.active);
      const currentWeek = quarterPlan?.currentWeek ?? 1;
      const activePhase =
        quarterPlan?.phases?.find(
          (p: { startWeek: number; endWeek: number }) =>
            currentWeek >= p.startWeek && currentWeek <= p.endWeek
        ) ?? null;

      const systemInstruction = `You are IronPulse AI Coach, a knowledgeable, pragmatic strength, conditioning, mobility, and rehab-aware gym coach speaking to ${profileName}.
Keep answers practical, concise, mobile-readable (use short paragraphs or bullet points), and tailored to the user's real profile below. Factor their age (${age}) and joint comfort trends into recovery, rest, and movement safety advice.

ATHLETE PROFILE:
- Profile: ${profileName}
- Age: ${age} · Experience: ${experienceLevel}
- Training Goals: ${Array.isArray(goals) && goals.length ? goals.join(", ") : "Hypertrophy"}
- Preferred Weight Unit: ${unit}
- Available Equipment: ${Array.isArray(equipment) && equipment.length ? equipment.join(", ") : "Full Gym"}
- Active Injuries: ${
        activeInjuries.length
          ? activeInjuries.map((i) => `${i.area} (${i.severity}): ${i.notes}`).join(" | ")
          : "None reported"
      }
      - Quarter Roadmap: ${
        quarterPlan
          ? `${quarterPlan.title} — Currently Week ${currentWeek}/12 (${activePhase ? `${activePhase.name}${activePhase.splitName ? ` [${activePhase.splitName}]` : ""}: ${activePhase.intensityGuidance}` : "Active"}) | Rollout: ${quarterPlan.splitProgressionMode || "gradual"} | Active Tracks: ${Array.isArray(quarterPlan.tracks) ? quarterPlan.tracks.filter((t: { enabled?: boolean }) => t.enabled).map((t: { name: string; scheduleMode: string; daysPerWeek: number }) => `${t.name} (${t.scheduleMode === "dedicated_days" ? `${t.daysPerWeek}d/wk` : "daily add-on"})`).join("; ") : "Default"}`
          : "Not configured"
      }

CURRENT ROUTINE:
${
  Array.isArray(currentRoutine) && currentRoutine.length
    ? currentRoutine
        .map(
          (d: {
            dayName: string;
            focus: string;
            exercises: {
              exerciseName: string;
              block?: string;
              targetSets: number;
              targetReps: string;
              restSeconds?: number;
              transitionRestSeconds?: number;
            }[];
          }) =>
            `${d.dayName} (${d.focus}): ${d.exercises
              .map(
                (e) =>
                  `${e.exerciseName} [${e.block ?? "Strength"}] ${e.targetSets}x${e.targetReps} (rest ${e.restSeconds ?? 90}s / next ${e.transitionRestSeconds ?? 90}s)`
              )
              .join(", ")}`
        )
        .join("\n")
    : "No routine planned yet."
}

LAST ${Array.isArray(recentWorkouts) ? Math.min(recentWorkouts.length, 10) : 0} LOGGED WORKOUTS:
${
  Array.isArray(recentWorkouts) && recentWorkouts.length
    ? recentWorkouts
        .slice(0, 10)
        .map(
          (w: {
            date: string;
            weekNumber?: number;
            dayName: string;
            jointComfort?: string;
            totalVolume: number;
            exercises: { exerciseName: string; sets: { weight: number; reps: number; completed: boolean }[] }[];
          }) =>
            `- ${w.date.slice(0, 10)} (W${w.weekNumber ?? 1}) | ${w.dayName} | Joint: ${w.jointComfort ?? "Pain-Free"} | Vol: ${Math.round(w.totalVolume)}${unit} | ${w.exercises
              .map((ex) => {
                const done = ex.sets.filter((s) => s.completed);
                const top = done.length ? `${Math.max(...done.map((s) => s.weight))}${unit}x${done[0].reps}` : "0 sets";
                return `${ex.exerciseName} (${done.length} sets, top ${top})`;
              })
              .join("; ")}`
        )
        .join("\n")
    : "No workouts logged yet."
}`;

      const ai = getGeminiClient();
      const contents = [
        ...(Array.isArray(history)
          ? history.slice(-12).map((m: { role: string; text: string }) => ({
              role: m.role === "model" ? "model" : "user",
              parts: [{ text: String(m.text ?? "") }],
            }))
          : []),
        {
          role: "user",
          parts: [{ text: String(message) }],
        },
      ];

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
        },
      });

      return res.json({ reply: response.text ?? "I couldn't generate a response right now. Please try again." });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 5. Open Food Facts Free Food Search (No API Key, No USDA)
  app.get("/api/food/search", async (req, res) => {
    try {
      const query = String(req.query.q ?? "").trim();
      if (query.length < 2) {
        return res.json({ items: [] });
      }

      const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
      url.searchParams.set("search_terms", query);
      url.searchParams.set("search_simple", "1");
      url.searchParams.set("action", "process");
      url.searchParams.set("json", "1");
      url.searchParams.set("page_size", "14");
      url.searchParams.set(
        "fields",
        "code,product_name,brands,nutriments,serving_size,serving_quantity"
      );

      const response = await fetch(url.toString(), {
        headers: {
          "User-Agent": "IronPulseGymCoach/1.0 (fitness tracker)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(6500),
      });

      if (!response.ok) {
        return res.status(502).json({
          error: "Open Food Facts is temporarily unavailable.",
          items: [],
        });
      }

      const data = (await response.json()) as {
        products?: Array<{
          code?: string;
          product_name?: string;
          brands?: string;
          serving_size?: string;
          serving_quantity?: number;
          nutriments?: Record<string, number | string | undefined>;
        }>;
      };

      const items = (data.products ?? [])
        .map((p) => {
          const n = p.nutriments ?? {};
          const rawKcal =
            Number(n["energy-kcal_100g"]) ||
            (Number(n["energy_100g"]) ? Number(n["energy_100g"]) / 4.184 : 0);
          const protein = Number(n["proteins_100g"]) || 0;
          const carbs = Number(n["carbohydrates_100g"]) || 0;
          const fats = Number(n["fat_100g"]) || 0;
          const fiber = Number(n["fiber_100g"]);
          const name = (p.product_name ?? "").trim();

          if (!name || (!rawKcal && !protein && !carbs && !fats)) {
            return null;
          }

          const servingGramsRaw = Number(p.serving_quantity);
          const servingGrams =
            servingGramsRaw > 0 && servingGramsRaw <= 600 ? Math.round(servingGramsRaw) : 100;

          return {
            id: `off_${p.code || Math.random().toString(36).slice(2, 9)}`,
            name,
            brand: p.brands ? String(p.brands).split(",")[0].trim() : undefined,
            source: "Open Food Facts" as const,
            servingLabel: p.serving_size ? String(p.serving_size).trim() : `${servingGrams}g`,
            servingGrams,
            per100g: {
              calories: Math.round(rawKcal),
              protein: Math.round(protein * 10) / 10,
              carbs: Math.round(carbs * 10) / 10,
              fats: Math.round(fats * 10) / 10,
              fiber: Number.isFinite(fiber) ? Math.round(fiber * 10) / 10 : undefined,
            },
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .slice(0, 10);

      return res.json({ items });
    } catch (err) {
      return res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "Failed to query Open Food Facts.",
        items: [],
      });
    }
  });

  // 6. AI Session-Aware Daily Diet & Recovery Plan
  app.post("/api/ai/diet-advice", async (req, res) => {
    try {
      const {
        age = 30,
        weightKg = 72,
        heightCm = 174,
        biologicalSex = "neutral",
        dietaryPreference = "Balanced",
        goals = ["Hypertrophy"],
        injuries = [],
        dayLoad = {},
        loggedFoodsToday = [],
      } = req.body ?? {};

      const activeInjuries = (injuries as InjuryInput[]).filter((i) => i.active);
      const sessions = Array.isArray(dayLoad?.sessions) ? dayLoad.sessions : [];
      const sessionCount = Number(dayLoad?.sessionCount ?? sessions.length) || 0;

      const sessionSummaryText =
        sessions.length > 0
          ? sessions
              .map(
                (
                  s: {
                    dayName?: string;
                    durationMinutes?: number;
                    completedSets?: number;
                    blocks?: string[];
                  },
                  idx: number
                ) =>
                  `${idx + 1}. ${s.dayName ?? "Training Session"} (${s.durationMinutes ?? 45} min, ${s.completedSets ?? 0} sets, blocks: ${(s.blocks ?? []).join(", ")})`
              )
              .join("\n")
          : "0 sessions logged today (Rest & Recovery Day).";

      const loggedFoodSummary =
        Array.isArray(loggedFoodsToday) && loggedFoodsToday.length > 0
          ? loggedFoodsToday
              .map(
                (f: { name: string; calories: number; protein: number; carbs: number; fats: number }) =>
                  `${f.name} (${f.calories} kcal, P ${f.protein}g / C ${f.carbs}g / F ${f.fats}g)`
              )
              .join("; ")
          : "None logged yet today.";

      const prompt = `Create a practical, session-aware daily nutrition & recovery plan for today.

ATHLETE STATS:
- Age: ${age} yrs
- Weight: ${weightKg} kg
- Height: ${heightCm} cm
- Baseline Sex Formula Reference: ${biologicalSex}
- Dietary Preference: ${dietaryPreference}
- Training Goals: ${Array.isArray(goals) && goals.length ? goals.join(", ") : "Hypertrophy"}
- Active Injuries: ${
        activeInjuries.length
          ? activeInjuries.map((i) => `${i.area} (${i.severity}): ${i.notes}`).join(" | ")
          : "None"
      }

TODAY'S WORKOUT LOAD (${sessionCount} session${sessionCount === 1 ? "" : "s"}, ${dayLoad?.totalMinutes ?? 0} total minutes, ~${dayLoad?.estimatedBurnKcal ?? 0} active kcal):
${sessionSummaryText}

FOODS ALREADY LOGGED TODAY:
${loggedFoodSummary}

REQUIREMENTS:
1. Scale calories, carbs, protein, and hydration specifically to the ${sessionCount} session(s) done/active today (if 2 or 3+ sessions today, include clear between-session carb/protein/electrolyte fueling windows; if 0 sessions, focus on steady rest-day protein & recovery).
2. Respect the ${dietaryPreference} preference strictly in all suggested food examples.
3. Factor age (${age}) and any active injuries into the recovery tips.
4. Keep meal food examples practical, everyday whole foods or easily found groceries.`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            "You are a sports nutritionist and recovery coach. Return structured JSON matching the schema with realistic calorie/macro math and practical daily meal timing.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              strategySummary: { type: Type.STRING },
              calorieTarget: { type: Type.INTEGER },
              proteinGrams: { type: Type.INTEGER },
              carbsGrams: { type: Type.INTEGER },
              fatGrams: { type: Type.INTEGER },
              hydrationLiters: { type: Type.NUMBER },
              mealPlan: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timing: { type: Type.STRING },
                    title: { type: Type.STRING },
                    calories: { type: Type.INTEGER },
                    proteinG: { type: Type.INTEGER },
                    carbsG: { type: Type.INTEGER },
                    fatsG: { type: Type.INTEGER },
                    foods: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    why: { type: Type.STRING },
                  },
                  required: [
                    "timing",
                    "title",
                    "calories",
                    "proteinG",
                    "carbsG",
                    "fatsG",
                    "foods",
                    "why",
                  ],
                },
              },
              recoveryTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "headline",
              "strategySummary",
              "calorieTarget",
              "proteinGrams",
              "carbsGrams",
              "fatGrams",
              "hydrationLiters",
              "mealPlan",
              "recoveryTips",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 7. Google Sheets Apps Script DB Sync Proxy (SSRF-hardened host allowlist)
  const ALLOWED_SCRIPT_HOSTS = new Set([
    "script.google.com",
    "script.googleusercontent.com",
  ]);

  function validateAppsScriptUrl(rawUrl: string): URL {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      throw new Error("Invalid Google Apps Script URL.");
    }
    if (parsed.protocol !== "https:") {
      throw new Error("Apps Script URL must use HTTPS.");
    }
    if (parsed.hostname !== "script.google.com" || !parsed.pathname.startsWith("/macros/s/")) {
      throw new Error(
        "URL must be a Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)."
      );
    }
    return parsed;
  }

  async function safeAppsScriptCall(
    rawUrl: string,
    options: { method: "GET" | "POST"; body?: unknown }
  ) {
    const initialUrl = validateAppsScriptUrl(rawUrl);
    const targetUrl = new URL(initialUrl.toString());
    if (options.method === "GET") {
      targetUrl.searchParams.set("action", "pull");
    }

    let response = await fetch(targetUrl.toString(), {
      method: options.method,
      headers:
        options.method === "POST"
          ? { "Content-Type": "application/json" }
          : undefined,
      body: options.method === "POST" ? JSON.stringify(options.body ?? {}) : undefined,
      redirect: "manual",
    });

    let hops = 0;
    while (response.status >= 300 && response.status < 400 && hops < 4) {
      const location = response.headers.get("location");
      if (!location) break;
      const nextUrl = new URL(location, targetUrl);
      if (nextUrl.protocol !== "https:" || !ALLOWED_SCRIPT_HOSTS.has(nextUrl.hostname)) {
        throw new Error("Blocked unexpected redirect host from Apps Script.");
      }
      response = await fetch(nextUrl.toString(), {
        method: "GET",
        redirect: "manual",
      });
      hops++;
    }

    const text = await response.text();
    let parsedJson: Record<string, unknown>;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      throw new Error(
        "Google Apps Script did not return JSON. Make sure you deployed as Web App with access set to 'Anyone'."
      );
    }

    if (!parsedJson.ok) {
      throw new Error(String(parsedJson.error || "Apps Script returned an error."));
    }

    return parsedJson;
  }

  app.post("/api/sheets/test", async (req, res) => {
    try {
      const { scriptUrl } = req.body ?? {};
      if (!scriptUrl || typeof scriptUrl !== "string") {
        return res.status(400).json({ error: "Please provide a Google Apps Script Web App URL." });
      }
      const data = await safeAppsScriptCall(scriptUrl, {
        method: "POST",
        body: { action: "ping" },
      });
      return res.json(data);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : "Failed to verify Google Sheet connection.",
      });
    }
  });

  app.post("/api/sheets/push", async (req, res) => {
    try {
      const { scriptUrl, profile, profiles } = req.body ?? {};
      if (!scriptUrl || typeof scriptUrl !== "string") {
        return res.status(400).json({ error: "Missing Google Apps Script Web App URL." });
      }
      const payloadProfiles = Array.isArray(profiles)
        ? profiles
        : profile && typeof profile === "object"
        ? [profile]
        : null;
      if (!payloadProfiles || payloadProfiles.length === 0) {
        return res.status(400).json({ error: "Invalid profiles payload." });
      }
      const data = await safeAppsScriptCall(scriptUrl, {
        method: "POST",
        body: { action: "push", profiles: payloadProfiles },
      });
      return res.json(data);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : "Failed to push data to Google Sheet.",
      });
    }
  });

  app.post("/api/sheets/pull", async (req, res) => {
    try {
      const { scriptUrl } = req.body ?? {};
      if (!scriptUrl || typeof scriptUrl !== "string") {
        return res.status(400).json({ error: "Missing Google Apps Script Web App URL." });
      }
      const data = await safeAppsScriptCall(scriptUrl, { method: "GET" });
      return res.json(data);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : "Failed to load data from Google Sheet.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`IronPulse server listening on http://localhost:${PORT}`);
  });
}

startServer();
