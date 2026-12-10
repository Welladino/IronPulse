import React, { useEffect, useMemo, useState } from "react";
import {
  Utensils,
  Sparkles,
  Calculator,
  Search,
  Plus,
  Trash2,
  Droplets,
  SlidersHorizontal,
  Loader2,
  AlertCircle,
  Check,
} from "lucide-react";
import {
  BiologicalSex,
  DietAdvicePlan,
  DietaryPreference,
  FoodItem,
  LoggedFoodEntry,
  MealWindow,
  UserProfile,
} from "../types";
import {
  computeFormulaDietPlan,
  getLocalDateKey,
  scaleFoodMacros,
  searchWholeFoods,
  summarizeDayTrainingLoad,
} from "../lib/nutrition";
import { uid } from "../lib/storage";

interface DietNutritionTabProps {
  profile: UserProfile;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
}

const DIET_PREFERENCES: DietaryPreference[] = [
  "Balanced",
  "High-Protein",
  "Vegetarian",
  "Vegan",
  "Low-Carb",
  "Dairy-Free",
];

const SEX_OPTIONS: { id: BiologicalSex; label: string }[] = [
  { id: "male", label: "Male" },
  { id: "female", label: "Female" },
  { id: "neutral", label: "Neutral" },
];

const MEAL_WINDOWS: MealWindow[] = [
  "Morning / Breakfast",
  "Pre-Workout",
  "Post-Workout",
  "Midday / Lunch",
  "Evening / Dinner",
  "Snack",
];

export const DietNutritionTab: React.FC<DietNutritionTabProps> = ({
  profile,
  onUpdateProfile,
}) => {
  const todayKey = getLocalDateKey();
  const [extraSessions, setExtraSessions] = useState(0);
  const [includeActiveSession, setIncludeActiveSession] = useState(true);
  const [showBodyEditor, setShowBodyEditor] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Food search & log state
  const [foodQuery, setFoodQuery] = useState("");
  const [offResults, setOffResults] = useState<FoodItem[]>([]);
  const [searchingOff, setSearchingOff] = useState(false);
  const [offError, setOffError] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [gramsInput, setGramsInput] = useState(150);
  const [mealWindow, setMealWindow] = useState<MealWindow>("Post-Workout");
  const [showCustomEntry, setShowCustomEntry] = useState(false);
  const [customFood, setCustomFood] = useState({
    name: "",
    calories: 400,
    protein: 30,
    carbs: 45,
    fats: 10,
  });

  const dayLoad = useMemo(
    () =>
      summarizeDayTrainingLoad(profile, todayKey, {
        includeActiveSession,
        extraPlannedSessions: extraSessions,
      }),
    [profile, todayKey, includeActiveSession, extraSessions]
  );

  const formulaPlan = useMemo(
    () => computeFormulaDietPlan(profile, dayLoad, todayKey),
    [profile, dayLoad, todayKey]
  );

  // Use saved AI plan only when it matches today's date and session count; otherwise use live formula estimate
  const activePlan: DietAdvicePlan = useMemo(() => {
    const saved = profile.savedDietPlan;
    if (
      saved &&
      saved.mode === "ai" &&
      saved.date === todayKey &&
      saved.sessionCountUsed === dayLoad.sessionCount
    ) {
      return saved;
    }
    return formulaPlan;
  }, [profile.savedDietPlan, todayKey, dayLoad.sessionCount, formulaPlan]);

  const todayLogs = useMemo(
    () => (profile.foodLogs ?? []).filter((f) => f.date === todayKey),
    [profile.foodLogs, todayKey]
  );

  const consumed = useMemo(() => {
    return todayLogs.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        protein: Math.round((acc.protein + item.protein) * 10) / 10,
        carbs: Math.round((acc.carbs + item.carbs) * 10) / 10,
        fats: Math.round((acc.fats + item.fats) * 10) / 10,
      }),
      { calories: 0, protein: 0, carbs: 0, fats: 0 }
    );
  }, [todayLogs]);

  const wholeFoodMatches = useMemo(
    () => searchWholeFoods(foodQuery),
    [foodQuery]
  );

  useEffect(() => {
    const q = foodQuery.trim();
    if (q.length < 2) {
      setOffResults([]);
      setOffError(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearchingOff(true);
      setOffError(null);
      try {
        const res = await fetch(`/api/food/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Open Food Facts lookup failed.");
        }
        setOffResults(Array.isArray(data.items) ? data.items : []);
      } catch (err) {
        setOffError(
          err instanceof Error
            ? err.message
            : "Offline — showing built-in whole foods."
        );
        setOffResults([]);
      } finally {
        setSearchingOff(false);
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [foodQuery]);

  const handleGenerateAiPlan = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiNotice(null);
    try {
      const res = await fetch("/api/ai/diet-advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age: profile.age,
          weightKg: profile.weightKg ?? 72,
          heightCm: profile.heightCm ?? 174,
          biologicalSex: profile.biologicalSex ?? "neutral",
          dietaryPreference: profile.dietaryPreference ?? "Balanced",
          goals: profile.goals,
          injuries: profile.injuries,
          dayLoad,
          loggedFoodsToday: todayLogs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "AI nutrition plan unavailable.");
      }

      const aiPlan: DietAdvicePlan = {
        generatedAt: new Date().toISOString(),
        date: todayKey,
        mode: "ai",
        sessionCountUsed: dayLoad.sessionCount,
        headline: data.headline,
        strategySummary: data.strategySummary,
        calorieTarget: Number(data.calorieTarget) || formulaPlan.calorieTarget,
        proteinGrams: Number(data.proteinGrams) || formulaPlan.proteinGrams,
        carbsGrams: Number(data.carbsGrams) || formulaPlan.carbsGrams,
        fatGrams: Number(data.fatGrams) || formulaPlan.fatGrams,
        hydrationLiters: Number(data.hydrationLiters) || formulaPlan.hydrationLiters,
        mealPlan: Array.isArray(data.mealPlan) ? data.mealPlan : formulaPlan.mealPlan,
        recoveryTips: Array.isArray(data.recoveryTips)
          ? data.recoveryTips
          : formulaPlan.recoveryTips,
      };

      onUpdateProfile((prev) => ({
        ...prev,
        savedDietPlan: aiPlan,
      }));
    } catch (err) {
      // Fall back cleanly to deterministic formula estimate
      onUpdateProfile((prev) => ({
        ...prev,
        savedDietPlan: null,
      }));
      const reason =
        err instanceof Error ? err.message : "AI service unavailable.";
      setAiNotice(
        `${reason} Switched to formula estimate using your age, weight, height, and ${dayLoad.sessionCount} session(s) today.`
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleUseFormulaEstimate = () => {
    setAiNotice(null);
    onUpdateProfile((prev) => ({
      ...prev,
      savedDietPlan: null,
    }));
  };

  const handleSelectFoodItem = (item: FoodItem) => {
    setSelectedFood(item);
    setGramsInput(item.servingGrams || 100);
  };

  const handleLogSelectedFood = () => {
    if (!selectedFood) return;
    const scaled = scaleFoodMacros(selectedFood, gramsInput);
    const entry: LoggedFoodEntry = {
      id: uid("food"),
      date: todayKey,
      mealWindow,
      name: selectedFood.brand
        ? `${selectedFood.name} (${selectedFood.brand})`
        : selectedFood.name,
      source: selectedFood.source,
      grams: Math.max(1, Math.round(gramsInput)),
      ...scaled,
    };
    onUpdateProfile((prev) => ({
      ...prev,
      foodLogs: [entry, ...(prev.foodLogs ?? [])],
    }));
    setSelectedFood(null);
  };

  const handleLogCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFood.name.trim()) return;
    const entry: LoggedFoodEntry = {
      id: uid("food"),
      date: todayKey,
      mealWindow,
      name: customFood.name.trim(),
      source: "Custom",
      grams: 100,
      calories: Math.max(0, Math.round(customFood.calories)),
      protein: Math.max(0, Math.round(customFood.protein)),
      carbs: Math.max(0, Math.round(customFood.carbs)),
      fats: Math.max(0, Math.round(customFood.fats)),
    };
    onUpdateProfile((prev) => ({
      ...prev,
      foodLogs: [entry, ...(prev.foodLogs ?? [])],
    }));
    setCustomFood({ name: "", calories: 400, protein: 30, carbs: 45, fats: 10 });
    setShowCustomEntry(false);
  };

  const handleRemoveFoodLog = (id: string) => {
    onUpdateProfile((prev) => ({
      ...prev,
      foodLogs: (prev.foodLogs ?? []).filter((f) => f.id !== id),
    }));
  };

  const macroRows = [
    {
      label: "Calories",
      unit: "kcal",
      current: consumed.calories,
      target: activePlan.calorieTarget,
      barClass: "bg-lime-400",
    },
    {
      label: "Protein",
      unit: "g",
      current: consumed.protein,
      target: activePlan.proteinGrams,
      barClass: "bg-emerald-400",
    },
    {
      label: "Carbs",
      unit: "g",
      current: consumed.carbs,
      target: activePlan.carbsGrams,
      barClass: "bg-sky-400",
    },
    {
      label: "Fats",
      unit: "g",
      current: consumed.fats,
      target: activePlan.fatGrams,
      barClass: "bg-amber-400",
    },
  ];

  return (
    <div className="space-y-7">
      {/* Page Title + Quick Body Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Diet & Recovery Fuel
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Age {profile.age} · {profile.weightKg ?? 72} kg · {profile.heightCm ?? 174} cm ·{" "}
            {profile.dietaryPreference ?? "Balanced"} · {dayLoad.sessionCount} session
            {dayLoad.sessionCount === 1 ? "" : "s"} today
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBodyEditor((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-200 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4 text-zinc-400" />
            Body & Diet Stats
          </button>

          <button
            type="button"
            onClick={handleUseFormulaEstimate}
            className={`min-h-[44px] px-4 rounded-xl border text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              activePlan.mode === "estimate"
                ? "bg-zinc-800 border-zinc-600 text-white"
                : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
            }`}
          >
            <Calculator className="w-4 h-4 text-zinc-400" />
            Formula Estimate
          </button>

          <button
            type="button"
            onClick={handleGenerateAiPlan}
            disabled={aiLoading}
            className="min-h-[44px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-60 text-zinc-950 text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            {aiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            AI Diet Plan
          </button>
        </div>
      </div>

      {/* Inline Body & Dietary Preference Editor */}
      {showBodyEditor && (
        <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">
              Body Metrics & Diet Preference
            </h2>
            <span className="text-xs text-zinc-400">
              Updates estimates live
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Weight (kg)</span>
              <input
                type="number"
                min={35}
                max={220}
                value={profile.weightKg ?? 72}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    weightKg: Math.max(35, Math.min(220, Number(e.target.value) || 72)),
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm font-bold text-white focus:outline-none focus:border-lime-400"
              />
            </label>

            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Height (cm)</span>
              <input
                type="number"
                min={120}
                max={230}
                value={profile.heightCm ?? 174}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    heightCm: Math.max(120, Math.min(230, Number(e.target.value) || 174)),
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm font-bold text-white focus:outline-none focus:border-lime-400"
              />
            </label>

            <label className="block">
              <span className="block text-xs text-zinc-400 mb-1">Age (yrs)</span>
              <input
                type="number"
                min={13}
                max={95}
                value={profile.age}
                onChange={(e) =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    age: Math.max(13, Math.min(95, Number(e.target.value) || 30)),
                  }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm font-bold text-white focus:outline-none focus:border-lime-400"
              />
            </label>

            <div>
              <span className="block text-xs text-zinc-400 mb-1">Metabolic Baseline</span>
              <div className="grid grid-cols-3 gap-1.5">
                {SEX_OPTIONS.map((opt) => {
                  const selected = (profile.biologicalSex ?? "neutral") === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onUpdateProfile((prev) => ({ ...prev, biologicalSex: opt.id }))
                      }
                      className={`min-h-[44px] rounded-xl border text-xs font-medium transition-colors ${
                        selected
                          ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                          : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs text-zinc-400 mb-1.5">Dietary Style</span>
            <div className="flex flex-wrap gap-2">
              {DIET_PREFERENCES.map((pref) => {
                const selected = (profile.dietaryPreference ?? "Balanced") === pref;
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() =>
                      onUpdateProfile((prev) => ({ ...prev, dietaryPreference: pref }))
                    }
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold transition-colors ${
                      selected
                        ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {aiNotice && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-sm text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{aiNotice}</span>
        </div>
      )}

      {/* Section 1: Today's Training Load + Daily Targets */}
      <section className="bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-zinc-800/70">
          <div>
            <div className="text-xs font-medium text-lime-400">
              {activePlan.mode === "ai" ? "AI Diet Coach" : "Formula Estimate"} · {dayLoad.intensityTier}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
              {activePlan.headline}
            </h2>
            <p className="text-sm text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              {activePlan.strategySummary}
            </p>
          </div>

          {/* Multi-Session Day Selector / Preview */}
          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <span className="text-xs text-zinc-400">
              Sessions counted today ({dayLoad.totalMinutes} min · ~{dayLoad.estimatedBurnKcal} active kcal)
            </span>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3].map((extra) => {
                const active = extraSessions === extra;
                return (
                  <button
                    key={extra}
                    type="button"
                    onClick={() => setExtraSessions(extra)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? "bg-lime-400 text-zinc-950 border-lime-400"
                        : "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                    }`}
                  >
                    {extra === 0 ? "Actual Only" : `+${extra} Planned`}
                  </button>
                );
              })}
            </div>
            {profile.activeSession && (
              <button
                type="button"
                onClick={() => setIncludeActiveSession((v) => !v)}
                className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1.5 min-h-[32px]"
              >
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center ${
                    includeActiveSession
                      ? "bg-lime-400 border-lime-400 text-zinc-950"
                      : "border-zinc-700 text-transparent"
                  }`}
                >
                  <Check className="w-3 h-3" />
                </span>
                Include active workout in progress
              </button>
            )}
          </div>
        </div>

        {/* Daily Macro & Hydration Progress */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {macroRows.map((m) => {
            const pct = m.target > 0 ? Math.min(100, Math.round((m.current / m.target) * 100)) : 0;
            return (
              <div key={m.label} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-400">{m.label}</span>
                  <span className="text-xs font-mono-num text-zinc-400">{pct}%</span>
                </div>
                <div className="font-mono-num text-lg font-bold text-white">
                  {m.current}{" "}
                  <span className="text-xs font-normal text-zinc-500">
                    / {m.target} {m.unit}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${m.barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Droplets className="w-3.5 h-3.5 text-cyan-400" />
              Hydration Target
            </div>
            <div className="font-mono-num text-lg font-bold text-white">
              {activePlan.hydrationLiters} L
            </div>
            <p className="text-xs text-zinc-500 leading-snug">
              {dayLoad.sessionCount >= 2
                ? "Add electrolytes between sessions"
                : "Steady hydration across the day"}
            </p>
          </div>
        </div>

        {/* Today's Sessions List (if any) */}
        {dayLoad.sessions.length > 0 && (
          <div className="pt-4 border-t border-zinc-800/70">
            <div className="text-xs font-medium text-zinc-400 mb-2">
              Sessions Factored Into Today&apos;s Fueling
            </div>
            <div className="divide-y divide-zinc-800/60">
              {dayLoad.sessions.map((s, idx) => (
                <div
                  key={s.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div className="font-medium text-zinc-200">
                    {idx + 1}. {s.dayName}
                    {s.isActiveInProgress && (
                      <span className="text-xs text-lime-400 ml-2">In progress</span>
                    )}
                  </div>
                  <div className="text-xs font-mono-num text-zinc-400">
                    {s.durationMinutes} min · {s.completedSets} sets · {s.blocks.join(" / ")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Meal Timing Windows */}
        <div className="pt-4 border-t border-zinc-800/70 space-y-4">
          <h3 className="text-base font-semibold text-white">
            Recommended Meal Timing ({activePlan.mealPlan.length} Windows)
          </h3>
          <div className="divide-y divide-zinc-800/70">
            {activePlan.mealPlan.map((meal, idx) => (
              <div key={`${meal.timing}_${idx}`} className="py-4 first:pt-1 last:pb-1 space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-xs font-semibold text-lime-400">
                      {meal.timing}
                    </span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span className="text-sm font-semibold text-white">{meal.title}</span>
                  </div>
                  <div className="text-xs font-mono-num text-zinc-300">
                    {meal.calories} kcal · P {meal.proteinG}g · C {meal.carbsG}g · F {meal.fatsG}g
                  </div>
                </div>
                <p className="text-sm text-zinc-300">
                  {meal.foods.join(" · ")}
                </p>
                <p className="text-xs text-zinc-500 leading-relaxed">{meal.why}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Recovery & Injury Nutrition Tips */}
        {activePlan.recoveryTips.length > 0 && (
          <div className="pt-4 border-t border-zinc-800/70 space-y-2.5">
            <h3 className="text-base font-semibold text-white">
              Recovery & Injury Nutrition Notes
            </h3>
            <ul className="space-y-2 text-sm text-zinc-300">
              {activePlan.recoveryTips.map((tip, i) => (
                <li key={i} className="leading-relaxed">
                  {i + 1}. {tip}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Section 2: Food Lookup (Open Food Facts + Whole-Food Reference) & Daily Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Utensils className="w-5 h-5 text-lime-400" />
                Food Lookup & Logger
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Built-in Whole Foods + live Open Food Facts search
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomEntry((v) => !v)}
              className="min-h-[40px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs font-medium text-zinc-200 whitespace-nowrap"
            >
              {showCustomEntry ? "Back to Search" : "+ Custom Meal"}
            </button>
          </div>

          {/* Meal Window Selector */}
          <div className="flex flex-wrap gap-1.5">
            {MEAL_WINDOWS.map((win) => (
              <button
                key={win}
                type="button"
                onClick={() => setMealWindow(win)}
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors ${
                  mealWindow === win
                    ? "bg-lime-400/15 border-lime-400/60 text-lime-300"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {win}
              </button>
            ))}
          </div>

          {showCustomEntry ? (
            <form onSubmit={handleLogCustomFood} className="space-y-3 pt-1">
              <input
                type="text"
                value={customFood.name}
                onChange={(e) => setCustomFood((p) => ({ ...p, name: e.target.value }))}
                placeholder="Meal name (e.g. Chicken Rice Bowl)"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="block">
                  <span className="block text-xs text-zinc-400 mb-1">Calories</span>
                  <input
                    type="number"
                    min={0}
                    value={customFood.calories}
                    onChange={(e) =>
                      setCustomFood((p) => ({ ...p, calories: Number(e.target.value) || 0 }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-zinc-400 mb-1">Protein (g)</span>
                  <input
                    type="number"
                    min={0}
                    value={customFood.protein}
                    onChange={(e) =>
                      setCustomFood((p) => ({ ...p, protein: Number(e.target.value) || 0 }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-zinc-400 mb-1">Carbs (g)</span>
                  <input
                    type="number"
                    min={0}
                    value={customFood.carbs}
                    onChange={(e) =>
                      setCustomFood((p) => ({ ...p, carbs: Number(e.target.value) || 0 }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm text-white"
                  />
                </label>
                <label className="block">
                  <span className="block text-xs text-zinc-400 mb-1">Fats (g)</span>
                  <input
                    type="number"
                    min={0}
                    value={customFood.fats}
                    onChange={(e) =>
                      setCustomFood((p) => ({ ...p, fats: Number(e.target.value) || 0 }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-zinc-950 border border-zinc-800 font-mono-num text-sm text-white"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={!customFood.name.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-lime-400 hover:bg-lime-300 disabled:opacity-40 text-zinc-950 font-bold text-sm flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Log Custom Meal
              </button>
            </form>
          ) : (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={foodQuery}
                  onChange={(e) => setFoodQuery(e.target.value)}
                  placeholder="Search whole foods or packaged items (e.g. oats, whey, salmon, greek yogurt)"
                  className="w-full min-h-[46px] pl-10 pr-10 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-lime-400"
                />
                {searchingOff && (
                  <Loader2 className="w-4 h-4 text-lime-400 animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
                )}
              </div>

              {selectedFood && (
                <div className="p-4 rounded-2xl bg-zinc-950 border border-lime-400/40 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {selectedFood.name}
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {selectedFood.source}
                        {selectedFood.brand ? ` · ${selectedFood.brand}` : ""} · Default{" "}
                        {selectedFood.servingLabel}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFood(null)}
                      className="text-xs text-zinc-400 hover:text-white min-h-[32px] px-2"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 text-xs text-zinc-300">
                      <span>Amount (g):</span>
                      <input
                        type="number"
                        min={1}
                        max={2000}
                        value={gramsInput}
                        onChange={(e) => setGramsInput(Math.max(1, Number(e.target.value) || 100))}
                        className="w-24 min-h-[40px] px-3 rounded-xl bg-zinc-900 border border-zinc-800 font-mono-num text-sm text-white"
                      />
                    </label>
                    {[0.5, 1, 1.5, 2].map((mult) => {
                      const targetG = Math.round((selectedFood.servingGrams || 100) * mult);
                      return (
                        <button
                          key={mult}
                          type="button"
                          onClick={() => setGramsInput(targetG)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-mono-num text-zinc-300"
                        >
                          {mult}x ({targetG}g)
                        </button>
                      );
                    })}
                  </div>

                  {(() => {
                    const scaled = scaleFoodMacros(selectedFood, gramsInput);
                    return (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="text-xs font-mono-num text-zinc-300">
                          {scaled.calories} kcal · P {scaled.protein}g · C {scaled.carbs}g · F{" "}
                          {scaled.fats}g
                        </div>
                        <button
                          type="button"
                          onClick={handleLogSelectedFood}
                          className="min-h-[42px] px-4 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 font-bold text-sm flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          Log to {mealWindow}
                        </button>
                      </div>
                    );
                  })()}
                </div>
              )}

              {offError && (
                <p className="text-xs text-amber-300">{offError}</p>
              )}

              {/* Combined Search Results */}
              <div className="divide-y divide-zinc-800/70 max-h-[420px] overflow-y-auto pr-1">
                {wholeFoodMatches.map((item) => {
                  const preview = scaleFoodMacros(item, item.servingGrams);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectFoodItem(item)}
                      className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-zinc-950/60 px-2 rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          Whole Food · {item.servingLabel}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono-num font-semibold text-zinc-200">
                          {preview.calories} kcal
                        </div>
                        <div className="text-[11px] font-mono-num text-zinc-500">
                          P {preview.protein} · C {preview.carbs} · F {preview.fats}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {offResults.map((item) => {
                  const preview = scaleFoodMacros(item, item.servingGrams);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectFoodItem(item)}
                      className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-zinc-950/60 px-2 rounded-xl transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5 truncate">
                          Open Food Facts{item.brand ? ` · ${item.brand}` : ""} ·{" "}
                          {item.servingLabel}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-mono-num font-semibold text-lime-300">
                          {preview.calories} kcal
                        </div>
                        <div className="text-[11px] font-mono-num text-zinc-500">
                          P {preview.protein} · C {preview.carbs} · F {preview.fats}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {wholeFoodMatches.length === 0 &&
                  offResults.length === 0 &&
                  !searchingOff && (
                    <div className="py-8 text-center text-sm text-zinc-500">
                      No matches found. Try another search or use &ldquo;+ Custom Meal&rdquo;.
                    </div>
                  )}
              </div>
            </>
          )}
        </section>

        {/* Logged Foods Today */}
        <section className="lg:col-span-5 bg-zinc-900/90 border border-zinc-800/80 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-white">Logged Today</h2>
            <span className="text-xs font-mono-num text-zinc-400">
              {todayLogs.length} {todayLogs.length === 1 ? "item" : "items"}
            </span>
          </div>

          {todayLogs.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-500 border border-dashed border-zinc-800 rounded-2xl">
              Search or tap any food on the left to track today&apos;s calories and macros.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {todayLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="py-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {entry.name}
                    </div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {entry.mealWindow} · {entry.grams}g · {entry.source}
                    </div>
                    <div className="text-xs font-mono-num text-zinc-300 mt-1">
                      {entry.calories} kcal · P {entry.protein}g · C {entry.carbs}g · F{" "}
                      {entry.fats}g
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFoodLog(entry.id)}
                    aria-label={`Remove ${entry.name}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
