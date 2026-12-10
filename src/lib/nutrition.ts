import {
  DietAdvicePlan,
  DietMealWindowPlan,
  FoodItem,
  LiftingBlock,
  UserProfile,
} from "../types";

export function getLocalDateKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export interface DaySessionSummary {
  id: string;
  dayName: string;
  durationMinutes: number;
  completedSets: number;
  totalVolume: number;
  blocks: LiftingBlock[];
  isActiveInProgress?: boolean;
}

export interface DayTrainingLoad {
  date: string;
  sessionCount: number;
  totalMinutes: number;
  totalSets: number;
  totalVolume: number;
  estimatedBurnKcal: number;
  blockCounts: Record<string, number>;
  sessions: DaySessionSummary[];
  intensityTier: "Rest Day" | "Light / Mobility" | "Moderate" | "High (Double/Multi)" | "Peak Multi-Session";
}

function estimateSessionBurnKcal(
  weightKg: number,
  durationMinutes: number,
  blocks: LiftingBlock[]
): number {
  const safeWeight = Math.max(40, Math.min(200, weightKg || 72));
  const mins = Math.max(15, durationMinutes || 45);
  let met = 5.0;
  if (blocks.includes("Stamina & Cardio")) met = 7.8;
  else if (blocks.includes("Compound")) met = 5.8;
  else if (blocks.includes("Targeted Isolation") || blocks.includes("Core")) met = 4.6;
  else if (blocks.includes("Yoga") || blocks.includes("Flexibility") || blocks.includes("Rehab & Mobility")) met = 3.0;
  // Standard kcal/min = (MET * 3.5 * kg) / 200
  return Math.round(((met * 3.5 * safeWeight) / 200) * mins);
}

export function summarizeDayTrainingLoad(
  profile: UserProfile,
  dateKey: string = getLocalDateKey(),
  options?: { includeActiveSession?: boolean; extraPlannedSessions?: number }
): DayTrainingLoad {
  const includeActive = options?.includeActiveSession ?? true;
  const extraPlanned = Math.max(0, Math.min(4, options?.extraPlannedSessions ?? 0));
  const weightKg = profile.weightKg ?? 72;

  const sessions: DaySessionSummary[] = [];

  for (const w of profile.workoutHistory) {
    if (getLocalDateKey(w.date) === dateKey) {
      const blocks = Array.from(
        new Set(w.exercises.map((ex) => ex.block || "Compound"))
      ) as LiftingBlock[];
      const completedSets = w.exercises.reduce(
        (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
        0
      );
      sessions.push({
        id: w.id,
        dayName: w.dayName,
        durationMinutes: Math.max(15, w.durationMinutes || 45),
        completedSets,
        totalVolume: w.totalVolume || 0,
        blocks,
      });
    }
  }

  if (
    includeActive &&
    profile.activeSession &&
    getLocalDateKey(profile.activeSession.startedAt) === dateKey
  ) {
    const active = profile.activeSession;
    const elapsedMins = Math.max(
      20,
      Math.round((Date.now() - new Date(active.startedAt).getTime()) / 60000) || 40
    );
    const blocks = Array.from(
      new Set(active.exercises.map((ex) => ex.block || "Compound"))
    ) as LiftingBlock[];
    const totalSets = active.exercises.reduce((s, ex) => s + ex.sets.length, 0);
    sessions.push({
      id: active.id,
      dayName: active.dayName,
      durationMinutes: Math.min(120, elapsedMins),
      completedSets: totalSets,
      totalVolume: 0,
      blocks,
      isActiveInProgress: true,
    });
  }

  for (let i = 0; i < extraPlanned; i++) {
    const fallbackDay = profile.routineDays[i % Math.max(1, profile.routineDays.length)];
    const blocks: LiftingBlock[] = fallbackDay
      ? (Array.from(new Set(fallbackDay.exercises.map((e) => e.block))) as LiftingBlock[])
      : ["Compound", "Stamina & Cardio"];
    sessions.push({
      id: `planned_extra_${i}`,
      dayName: fallbackDay?.dayName ?? `Planned Session ${i + 1}`,
      durationMinutes: 45,
      completedSets: fallbackDay
        ? fallbackDay.exercises.reduce((s, e) => s + (e.targetSets || 3), 0)
        : 12,
      totalVolume: 0,
      blocks,
    });
  }

  const blockCounts: Record<string, number> = {};
  let totalMinutes = 0;
  let totalSets = 0;
  let totalVolume = 0;
  let estimatedBurnKcal = 0;

  for (const s of sessions) {
    totalMinutes += s.durationMinutes;
    totalSets += s.completedSets;
    totalVolume += s.totalVolume;
    estimatedBurnKcal += estimateSessionBurnKcal(weightKg, s.durationMinutes, s.blocks);
    for (const b of s.blocks) {
      blockCounts[b] = (blockCounts[b] || 0) + 1;
    }
  }

  // Multi-session EPOC / recovery cost when >= 2 sessions occur on the same day
  if (sessions.length >= 2) {
    estimatedBurnKcal = Math.round(estimatedBurnKcal * (1 + (sessions.length - 1) * 0.08));
  }

  let intensityTier: DayTrainingLoad["intensityTier"] = "Rest Day";
  if (sessions.length >= 3) {
    intensityTier = "Peak Multi-Session";
  } else if (sessions.length === 2 || totalMinutes >= 85) {
    intensityTier = "High (Double/Multi)";
  } else if (sessions.length === 1) {
    const onlyMobility = sessions[0].blocks.every(
      (b) => b === "Yoga" || b === "Flexibility" || b === "Rehab & Mobility"
    );
    intensityTier = onlyMobility ? "Light / Mobility" : "Moderate";
  }

  return {
    date: dateKey,
    sessionCount: sessions.length,
    totalMinutes,
    totalSets,
    totalVolume,
    estimatedBurnKcal,
    blockCounts,
    sessions,
    intensityTier,
  };
}

export function computeFormulaDietPlan(
  profile: UserProfile,
  load: DayTrainingLoad,
  dateKey: string = getLocalDateKey()
): DietAdvicePlan {
  const age = Math.max(13, Math.min(95, profile.age || 30));
  const weightKg = Math.max(38, Math.min(200, profile.weightKg ?? 72));
  const heightCm = Math.max(120, Math.min(230, profile.heightCm ?? 174));
  const sex = profile.biologicalSex ?? "neutral";
  const pref = profile.dietaryPreference ?? "Balanced";

  const sexOffset = sex === "male" ? 5 : sex === "female" ? -161 : -78;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
  const baseTdee = Math.round(bmr * 1.35);

  const hasFatLoss = profile.goals.includes("Fat Loss");
  const hasGain =
    profile.goals.includes("Hypertrophy") || profile.goals.includes("Strength");
  const hasStamina = profile.goals.includes("Stamina & Cardio");

  let goalDelta = 0;
  if (hasFatLoss && !hasGain) {
    // Protect recovery on multi-session days with a gentler deficit
    goalDelta = load.sessionCount >= 3 ? -150 : load.sessionCount === 2 ? -250 : -350;
  } else if (hasGain && !hasFatLoss) {
    goalDelta = load.sessionCount >= 2 ? 300 : 220;
  } else if (hasStamina) {
    goalDelta = 100;
  }

  const calorieTarget = Math.max(
    1350,
    Math.round((baseTdee + load.estimatedBurnKcal + goalDelta) / 10) * 10
  );

  // Protein g/kg scaled for age (40+ benefits from slightly higher per-meal leucine trigger) & training load
  let proteinPerKg = 1.85;
  if (pref === "High-Protein" || hasGain || hasFatLoss) proteinPerKg = 2.05;
  if (age >= 45) proteinPerKg += 0.1;
  if (load.sessionCount === 0 && !hasGain && !hasFatLoss) proteinPerKg = 1.6;
  if (pref === "Vegan") proteinPerKg = Math.max(1.75, proteinPerKg - 0.1);

  const proteinGrams = Math.round(weightKg * proteinPerKg);

  // Fats vs Carbs depending on Low-Carb preference & multi-session carb demand
  let fatGrams: number;
  let carbsGrams: number;

  if (pref === "Low-Carb") {
    carbsGrams = Math.max(45, Math.min(110, 50 + load.sessionCount * 20));
    fatGrams = Math.max(55, Math.round((calorieTarget - proteinGrams * 4 - carbsGrams * 4) / 9));
  } else {
    const fatRatio = hasStamina || load.sessionCount >= 2 ? 0.24 : 0.28;
    fatGrams = Math.max(45, Math.round((calorieTarget * fatRatio) / 9));
    const remainingKcal = Math.max(300, calorieTarget - proteinGrams * 4 - fatGrams * 9);
    carbsGrams = Math.round(remainingKcal / 4);
  }

  const hydrationLiters =
    Math.round((weightKg * 0.033 + (load.totalMinutes / 60) * 0.7) * 10) / 10;

  const proteinSourceText =
    pref === "Vegan"
      ? "firm tofu, tempeh, edamame, lentils, or plant protein"
      : pref === "Vegetarian"
      ? "Greek yogurt, cottage cheese, eggs, paneer, or whey"
      : pref === "Dairy-Free"
      ? "chicken breast, salmon, eggs, or plant protein"
      : "chicken breast, Greek yogurt, eggs, salmon, or whey";

  const carbSourceText =
    pref === "Low-Carb"
      ? "berries, leafy greens, avocado, chia seeds, and roasted cauliflower"
      : "oats, white/jasmine rice, bananas, potatoes, and whole-grain toast";

  const mealPlan: DietMealWindowPlan[] = [];

  if (load.sessionCount === 0) {
    mealPlan.push(
      {
        timing: "Morning",
        title: "Protein-Anchored Breakfast",
        calories: Math.round(calorieTarget * 0.3),
        proteinG: Math.round(proteinGrams * 0.33),
        carbsG: Math.round(carbsGrams * 0.3),
        fatsG: Math.round(fatGrams * 0.32),
        foods: [
          `High-protein base (${proteinSourceText})`,
          pref === "Low-Carb" ? "Spinach & chia pudding" : "Rolled oats or berries",
        ],
        why: "Rest day muscle protein synthesis starts with 30–40g morning protein and steady energy.",
      },
      {
        timing: "Midday",
        title: "Balanced Micronutrient Lunch",
        calories: Math.round(calorieTarget * 0.35),
        proteinG: Math.round(proteinGrams * 0.34),
        carbsG: Math.round(carbsGrams * 0.38),
        fatsG: Math.round(fatGrams * 0.34),
        foods: [
          `Lean protein (${proteinSourceText})`,
          "Mixed vegetables + olive oil or avocado",
          pref === "Low-Carb" ? "Mixed greens salad" : "Quinoa, rice, or sweet potato",
        ],
        why: "Replenishes trace minerals and supports joint & tissue repair between training days.",
      },
      {
        timing: "Evening",
        title: "Recovery & Anti-Inflammatory Dinner",
        calories: Math.round(calorieTarget * 0.35),
        proteinG: Math.round(proteinGrams * 0.33),
        carbsG: Math.round(carbsGrams * 0.32),
        fatsG: Math.round(fatGrams * 0.34),
        foods: [
          pref === "Vegan" || pref === "Vegetarian"
            ? "Lentils, tofu, walnuts & steamed broccoli"
            : "Salmon or lean meat + olive oil & greens",
          "Herbal tea or tart cherry for sleep recovery",
        ],
        why: "Omega-3s and slow-digesting evening protein keep overnight repair steady.",
      }
    );
  } else if (load.sessionCount === 1) {
    mealPlan.push(
      {
        timing: "60–90m Pre-Session",
        title: "Pre-Workout Fuel",
        calories: Math.round(calorieTarget * 0.24),
        proteinG: Math.round(proteinGrams * 0.22),
        carbsG: Math.round(carbsGrams * 0.3),
        fatsG: Math.round(fatGrams * 0.16),
        foods: [
          pref === "Low-Carb"
            ? "Eggs + berries & light MCT/nut butter"
            : "Oats, banana, or toast + honey",
          `Light protein (${proteinSourceText})`,
        ],
        why: "Lower fat right before training speeds digestion while carbs stabilize blood sugar.",
      },
      {
        timing: "Within 60m Post-Session",
        title: "Post-Workout Recovery Meal",
        calories: Math.round(calorieTarget * 0.34),
        proteinG: Math.round(proteinGrams * 0.36),
        carbsG: Math.round(carbsGrams * 0.4),
        fatsG: Math.round(fatGrams * 0.24),
        foods: [
          `Fast-absorbing protein (${proteinSourceText})`,
          carbSourceText,
        ],
        why: `Refuels the ${load.sessions[0]?.dayName ?? "training session"} and delivers ~35–45g protein for tissue repair.`,
      },
      {
        timing: "Main Opposite Meal",
        title: "Sustained Protein & Healthy Fats",
        calories: Math.round(calorieTarget * 0.42),
        proteinG: Math.round(proteinGrams * 0.42),
        carbsG: Math.round(carbsGrams * 0.3),
        fatsG: Math.round(fatGrams * 0.6),
        foods: [
          `Complete meal with ${proteinSourceText}`,
          "Avocado, almonds, or extra-virgin olive oil + dark greens",
        ],
        why: "Balances hormonal health, satiety, and micronutrient density across the rest of the day.",
      }
    );
  } else {
    // 2, 3, or more sessions in a single day!
    mealPlan.push(
      {
        timing: "Before Session 1",
        title: "First-Session Primer",
        calories: Math.round(calorieTarget * 0.2),
        proteinG: Math.round(proteinGrams * 0.2),
        carbsG: Math.round(carbsGrams * 0.24),
        fatsG: Math.round(fatGrams * 0.15),
        foods: [
          pref === "Low-Carb" ? "2-egg omelet + berries" : "Oats or sourdough + banana",
          "500 ml water + pinch of sea salt",
        ],
        why: "Primes glycogen and hydration early because multiple sessions compound daily energy demand.",
      },
      {
        timing: `Between Sessions (1 → ${load.sessionCount})`,
        title: "Inter-Session Rapid Refuel",
        calories: Math.round(calorieTarget * 0.3),
        proteinG: Math.round(proteinGrams * 0.28),
        carbsG: Math.round(carbsGrams * 0.38),
        fatsG: Math.round(fatGrams * 0.15),
        foods: [
          pref === "Low-Carb"
            ? "Protein shake + berries & electrolytes"
            : "White rice, ripe banana, or dates + fast protein shake/chicken",
          "Electrolyte water between every session",
        ],
        why: `With ${load.sessionCount} sessions today (${load.totalMinutes} min total), fast carbs & low fat refill muscle glycogen before the next session.`,
      },
      {
        timing: "Post-Final Session",
        title: "Full Glycogen & Tissue Rebuild",
        calories: Math.round(calorieTarget * 0.3),
        proteinG: Math.round(proteinGrams * 0.3),
        carbsG: Math.round(carbsGrams * 0.26),
        fatsG: Math.round(fatGrams * 0.35),
        foods: [
          `Generous serving of ${proteinSourceText}`,
          carbSourceText,
          "Colorful vegetables for potassium & magnesium",
        ],
        why: "Reverses cumulative fatigue across multi-session days and curbs late-evening cortisol.",
      },
      {
        timing: "Before Sleep",
        title: "Overnight Slow Recovery",
        calories: Math.round(calorieTarget * 0.2),
        proteinG: Math.round(proteinGrams * 0.22),
        carbsG: Math.round(carbsGrams * 0.12),
        fatsG: Math.round(fatGrams * 0.35),
        foods: [
          pref === "Vegan" || pref === "Dairy-Free"
            ? "Soy milk chia bowl or nut butter + plant shake"
            : "Greek yogurt or cottage cheese + walnuts/berries",
        ],
        why: "Slow-release amino acids support overnight recovery after a high-volume multi-session day.",
      }
    );
  }

  const recoveryTips: string[] = [];
  if (load.sessionCount >= 3) {
    recoveryTips.push(
      `3+ sessions today (${load.totalMinutes} min): prioritize 500–750 ml fluid with electrolytes after every session and keep fats light between workouts so carbs digest fast.`
    );
  } else if (load.sessionCount === 2) {
    recoveryTips.push(
      `Double-session day (${load.totalMinutes} min): split your carbohydrate intake around both workouts to avoid an energy crash in session two.`
    );
  } else if (load.sessionCount === 1) {
    recoveryTips.push(
      `Single training session logged (${load.totalMinutes} min): hit ~${Math.round(proteinGrams * 0.35)}g protein within 1–2 hours post-workout.`
    );
  } else {
    recoveryTips.push(
      `No training logged yet today: keep protein steady at ${proteinGrams}g across 3–4 meals so muscle repair stays active on rest days.`
    );
  }

  const activeInjuries = profile.injuries.filter((i) => i.active);
  if (activeInjuries.length > 0) {
    recoveryTips.push(
      `Active joint restriction (${activeInjuries.map((i) => i.area).join(", ")}): prioritize omega-3 fats, colorful produce, and vitamin C + collagen/gelatin or leucine-rich protein for connective tissue support.`
    );
  }

  if (age >= 40) {
    recoveryTips.push(
      `Age ${age} recovery buffer: aim for 35–40g protein per main meal rather than tiny snacks to maximize muscle protein synthesis.`
    );
  }

  if (load.blockCounts["Stamina & Cardio"] || hasStamina) {
    recoveryTips.push(
      "Cardio & stamina load raises sodium and glycogen needs — include potassium-rich sides (potato, banana, avocado) and lightly salted meals."
    );
  }

  const headline =
    load.sessionCount >= 3
      ? `High-Fuel Multi-Session Plan (${load.sessionCount} Sessions)`
      : load.sessionCount === 2
      ? "Double-Session Fueling Plan"
      : load.sessionCount === 1
      ? `Training-Day Nutrition (${load.sessions[0]?.dayName ?? "1 Session"})`
      : "Rest & Tissue Recovery Plan";

  const strategySummary = `Calculated from age ${age}, ${weightKg}kg, ${heightCm}cm, ${pref} preference, and ${load.sessionCount} session${
    load.sessionCount === 1 ? "" : "s"
  } (${load.totalMinutes} min, ~${load.estimatedBurnKcal} active kcal) using Mifflin-St Jeor + multi-session load scaling.`;

  return {
    generatedAt: new Date().toISOString(),
    date: dateKey,
    mode: "estimate",
    sessionCountUsed: load.sessionCount,
    headline,
    strategySummary,
    calorieTarget,
    proteinGrams,
    carbsGrams,
    fatGrams,
    hydrationLiters,
    mealPlan,
    recoveryTips,
  };
}

export const WHOLE_FOOD_STAPLES: FoodItem[] = [
  {
    id: "wf_chicken_breast",
    name: "Chicken Breast (Cooked, Skinless)",
    source: "Whole Food",
    servingLabel: "150g fillet",
    servingGrams: 150,
    per100g: { calories: 165, protein: 31, carbs: 0, fats: 3.6 },
  },
  {
    id: "wf_salmon",
    name: "Atlantic Salmon (Cooked)",
    source: "Whole Food",
    servingLabel: "150g fillet",
    servingGrams: 150,
    per100g: { calories: 206, protein: 22.1, carbs: 0, fats: 12.4 },
  },
  {
    id: "wf_eggs",
    name: "Whole Eggs (Boiled / Scrambled)",
    source: "Whole Food",
    servingLabel: "2 large eggs (100g)",
    servingGrams: 100,
    per100g: { calories: 143, protein: 12.6, carbs: 0.7, fats: 9.5 },
  },
  {
    id: "wf_greek_yogurt",
    name: "Greek Yogurt (Plain, Nonfat)",
    source: "Whole Food",
    servingLabel: "170g cup",
    servingGrams: 170,
    per100g: { calories: 59, protein: 10.2, carbs: 3.6, fats: 0.4 },
  },
  {
    id: "wf_whey_protein",
    name: "Whey Protein Isolate Powder",
    source: "Whole Food",
    servingLabel: "1 scoop (30g)",
    servingGrams: 30,
    per100g: { calories: 380, protein: 83, carbs: 5, fats: 2 },
  },
  {
    id: "wf_tofu",
    name: "Firm Tofu",
    source: "Whole Food",
    servingLabel: "150g block",
    servingGrams: 150,
    per100g: { calories: 144, protein: 17.3, carbs: 2.8, fats: 8.7 },
  },
  {
    id: "wf_lentils",
    name: "Cooked Lentils",
    source: "Whole Food",
    servingLabel: "1 cup (198g)",
    servingGrams: 198,
    per100g: { calories: 116, protein: 9.0, carbs: 20.1, fats: 0.4, fiber: 7.9 },
  },
  {
    id: "wf_white_rice",
    name: "White Rice (Cooked)",
    source: "Whole Food",
    servingLabel: "1 cup (180g)",
    servingGrams: 180,
    per100g: { calories: 130, protein: 2.7, carbs: 28.2, fats: 0.3 },
  },
  {
    id: "wf_brown_rice",
    name: "Brown Rice (Cooked)",
    source: "Whole Food",
    servingLabel: "1 cup (195g)",
    servingGrams: 195,
    per100g: { calories: 112, protein: 2.3, carbs: 23.5, fats: 0.8, fiber: 1.8 },
  },
  {
    id: "wf_oats",
    name: "Rolled Oats (Dry)",
    source: "Whole Food",
    servingLabel: "1/2 cup (45g)",
    servingGrams: 45,
    per100g: { calories: 389, protein: 16.9, carbs: 66.3, fats: 6.9, fiber: 10.6 },
  },
  {
    id: "wf_sweet_potato",
    name: "Sweet Potato (Baked)",
    source: "Whole Food",
    servingLabel: "1 medium (150g)",
    servingGrams: 150,
    per100g: { calories: 90, protein: 2.0, carbs: 20.7, fats: 0.2, fiber: 3.3 },
  },
  {
    id: "wf_banana",
    name: "Banana (Ripe)",
    source: "Whole Food",
    servingLabel: "1 medium (118g)",
    servingGrams: 118,
    per100g: { calories: 89, protein: 1.1, carbs: 22.8, fats: 0.3, fiber: 2.6 },
  },
  {
    id: "wf_blueberries",
    name: "Blueberries (Fresh / Frozen)",
    source: "Whole Food",
    servingLabel: "1 cup (148g)",
    servingGrams: 148,
    per100g: { calories: 57, protein: 0.7, carbs: 14.5, fats: 0.3, fiber: 2.4 },
  },
  {
    id: "wf_avocado",
    name: "Avocado",
    source: "Whole Food",
    servingLabel: "1/2 medium (75g)",
    servingGrams: 75,
    per100g: { calories: 160, protein: 2.0, carbs: 8.5, fats: 14.7, fiber: 6.7 },
  },
  {
    id: "wf_almonds",
    name: "Almonds (Raw / Roasted)",
    source: "Whole Food",
    servingLabel: "1 handful (28g)",
    servingGrams: 28,
    per100g: { calories: 579, protein: 21.2, carbs: 21.6, fats: 49.9, fiber: 12.5 },
  },
  {
    id: "wf_peanut_butter",
    name: "Natural Peanut Butter",
    source: "Whole Food",
    servingLabel: "2 tbsp (32g)",
    servingGrams: 32,
    per100g: { calories: 588, protein: 25.1, carbs: 20.0, fats: 50.4 },
  },
  {
    id: "wf_cottage_cheese",
    name: "Cottage Cheese (Low-Fat)",
    source: "Whole Food",
    servingLabel: "150g bowl",
    servingGrams: 150,
    per100g: { calories: 82, protein: 11.1, carbs: 3.4, fats: 2.3 },
  },
  {
    id: "wf_lean_beef",
    name: "Lean Ground Beef (93% Lean, Cooked)",
    source: "Whole Food",
    servingLabel: "150g portion",
    servingGrams: 150,
    per100g: { calories: 217, protein: 26.1, carbs: 0, fats: 11.8 },
  },
  {
    id: "wf_edamame",
    name: "Edamame (Shelled, Steamed)",
    source: "Whole Food",
    servingLabel: "1 cup (155g)",
    servingGrams: 155,
    per100g: { calories: 121, protein: 11.9, carbs: 8.9, fats: 5.2, fiber: 5.2 },
  },
  {
    id: "wf_paneer",
    name: "Paneer (Fresh Cheese)",
    source: "Whole Food",
    servingLabel: "100g portion",
    servingGrams: 100,
    per100g: { calories: 265, protein: 18.3, carbs: 1.2, fats: 20.8 },
  },
  {
    id: "wf_broccoli",
    name: "Broccoli (Steamed)",
    source: "Whole Food",
    servingLabel: "150g side",
    servingGrams: 150,
    per100g: { calories: 35, protein: 2.4, carbs: 7.2, fats: 0.4, fiber: 3.3 },
  },
  {
    id: "wf_olive_oil",
    name: "Extra Virgin Olive Oil",
    source: "Whole Food",
    servingLabel: "1 tbsp (14g)",
    servingGrams: 14,
    per100g: { calories: 884, protein: 0, carbs: 0, fats: 100 },
  },
];

export function scaleFoodMacros(item: FoodItem, grams: number) {
  const factor = Math.max(1, grams) / 100;
  return {
    calories: Math.round(item.per100g.calories * factor),
    protein: Math.round(item.per100g.protein * factor * 10) / 10,
    carbs: Math.round(item.per100g.carbs * factor * 10) / 10,
    fats: Math.round(item.per100g.fats * factor * 10) / 10,
  };
}

export function searchWholeFoods(query: string): FoodItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return WHOLE_FOOD_STAPLES.slice(0, 12);
  return WHOLE_FOOD_STAPLES.filter((item) =>
    item.name.toLowerCase().includes(q)
  );
}
