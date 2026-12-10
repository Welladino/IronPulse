import { useEffect, useMemo, useState } from "react";
import {
  Menu,
  RefreshCw,
  WifiOff,
  FileSpreadsheet,
  User,
} from "lucide-react";
import {
  AppStore,
  ExerciseDBItem,
  FitnessGoal,
  PlanSubTab,
  RoutineDay,
  TabId,
  UserProfile,
  WeightUnit,
} from "./types";
import { classifyExerciseBlock, getDefaultRestForBlock, loadExerciseDatabase } from "./lib/exerciseDb";
import {
  createBlankProfile,
  getPhaseForWeek,
  loadStore,
  normalizeProfile,
  reconcileRoutineWithDb,
  saveStore,
  uid,
} from "./lib/storage";
import { AppDrawer, APP_NAV_ITEMS, PLAN_SUB_ITEMS } from "./components/AppDrawer";
import { FormDemoModal } from "./components/FormDemoModal";
import { ProfileBackupModal } from "./components/ProfileBackupModal";
import { InjuriesGearTab } from "./components/InjuriesGearTab";
import { RoutinePlannerTab } from "./components/RoutinePlannerTab";
import { ActiveWorkoutTab } from "./components/ActiveWorkoutTab";
import { DashboardTab } from "./components/DashboardTab";
import { AiCoachTab } from "./components/AiCoachTab";
import { DietNutritionTab } from "./components/DietNutritionTab";
import { TrainingGuideTab } from "./components/TrainingGuideTab";

export default function App() {
  const [store, setStore] = useState<AppStore>(() => loadStore());
  const [activeTab, setActiveTab] = useState<TabId>("workout");
  const [planSubTab, setPlanSubTab] = useState<PlanSubTab>("tracks");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exercises, setExercises] = useState<ExerciseDBItem[]>([]);
  const [dbLoading, setDbLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [demoExercise, setDemoExercise] = useState<ExerciseDBItem | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, ExerciseDBItem>();
    exercises.forEach((ex) => map.set(ex.id, ex));
    return map;
  }, [exercises]);

  const activeProfile = useMemo(() => {
    return (
      store.profiles.find((p) => p.id === store.activeProfileId) ??
      store.profiles[0]
    );
  }, [store.profiles, store.activeProfileId]);

  useEffect(() => {
    saveStore(store);
  }, [store]);

  const fetchExercises = async (force = false) => {
    setDbLoading(true);
    setDbError(null);
    try {
      const { exercises: loaded } = await loadExerciseDatabase(force);
      setExercises(loaded);
      const map = new Map<string, ExerciseDBItem>();
      loaded.forEach((ex) => map.set(ex.id, ex));
      setStore((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => ({
          ...p,
          routineDays: reconcileRoutineWithDb(p.routineDays, map),
        })),
      }));
    } catch (err) {
      setDbError(
        err instanceof Error
          ? err.message
          : "Offline — unable to load exercise database."
      );
    } finally {
      setDbLoading(false);
    }
  };

  useEffect(() => {
    fetchExercises(false);
  }, []);

  const updateProfile = (updater: (prev: UserProfile) => UserProfile) => {
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? updater(p) : p
      ),
    }));
  };

  const handleSelectProfile = (id: string) => {
    setStore((prev) => ({
      ...prev,
      activeProfileId: id,
    }));
  };

  const handleAddProfile = (name: string, age: number, goal: FitnessGoal) => {
    const created = createBlankProfile(name, age, [goal]);
    setStore((prev) => ({
      ...prev,
      activeProfileId: created.id,
      profiles: [...prev.profiles, created],
    }));
  };

  const handleRenameProfile = (id: string, newName: string) => {
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === id ? { ...p, name: newName } : p
      ),
    }));
  };

  const handleDeleteProfile = (id: string) => {
    setStore((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const remaining = prev.profiles.filter((p) => p.id !== id);
      const nextActiveId =
        prev.activeProfileId === id ? remaining[0].id : prev.activeProfileId;
      return {
        ...prev,
        activeProfileId: nextActiveId,
        profiles: remaining,
      };
    });
  };

  const handleSetUnit = (unit: WeightUnit) => {
    updateProfile((prev) => ({ ...prev, unit }));
  };

  const handleImportProfileData = (
    imported: Partial<UserProfile>,
    mode: "json" | "csv"
  ) => {
    updateProfile((prev) => {
      if (mode === "csv") {
        const merged = [...(imported.workoutHistory ?? []), ...prev.workoutHistory];
        return { ...prev, workoutHistory: merged };
      }
      const normalized = normalizeProfile({
        ...prev,
        ...imported,
        id: prev.id,
      });
      return normalized;
    });
  };

  const handleStartDayWorkout = (day: RoutineDay) => {
    const currentWeek = activeProfile.quarterPlan.currentWeek;
    const activePhase = getPhaseForWeek(activeProfile.quarterPlan, currentWeek);

    const builtExercises = day.exercises.map((pe) => {
      const dbItem = exerciseMap.get(pe.exerciseId);
      const block = pe.block ?? classifyExerciseBlock(dbItem);
      const fallbackRest = getDefaultRestForBlock(block);
      const count = Math.max(1, (pe.targetSets || 3) + (activePhase.setsDelta || 0));
      const defaultReps = parseInt(pe.targetReps, 10) || 10;
      const mult = activePhase.restMultiplier || 1;
      const scaledSetRest = Math.max(
        15,
        Math.round(((pe.restSeconds || fallbackRest.restSeconds) * mult) / 5) * 5
      );
      const scaledTransitionRest = Math.max(
        15,
        Math.round(
          ((pe.transitionRestSeconds || fallbackRest.transitionRestSeconds) * mult) / 5
        ) * 5
      );

      let lastWeight = 0;
      for (const w of activeProfile.workoutHistory) {
        const match = w.exercises.find(
          (e) =>
            e.exerciseId === pe.exerciseId ||
            e.exerciseName.toLowerCase() === pe.exerciseName.toLowerCase()
        );
        if (match && match.sets.length > 0) {
          lastWeight = match.sets[0].weight;
          break;
        }
      }

      return {
        uid: uid("sx"),
        exerciseId: pe.exerciseId,
        exerciseName: dbItem?.name ?? pe.exerciseName,
        block,
        primaryMuscles: dbItem?.primaryMuscles ?? ["other"],
        equipment: dbItem?.equipment ?? null,
        restSeconds: scaledSetRest,
        transitionRestSeconds: scaledTransitionRest,
        notes: pe.notes,
        sets: Array.from({ length: count }).map(() => ({
          id: uid("set"),
          weight: lastWeight,
          reps: defaultReps,
          completed: false,
        })),
      };
    });

    updateProfile((prev) => ({
      ...prev,
      activeSession: {
        id: uid("sess"),
        dayId: day.id,
        dayName: day.dayName,
        weekNumber: currentWeek,
        phaseName: activePhase.name,
        startedAt: new Date().toISOString(),
        excludedEquipmentToday: [],
        exercises: builtExercises,
      },
    }));
    setActiveTab("workout");
  };

  const handleSaveSheetConfig = (url: string, autoSync: boolean) => {
    setStore((prev) => ({
      ...prev,
      sheetSyncUrl: url,
      autoSyncSheet: autoSync,
    }));
  };

  const handlePushToSheet = async (
    urlOverride?: string,
    profilesOverride?: UserProfile[]
  ) => {
    const targetUrl = (urlOverride ?? store.sheetSyncUrl ?? "").trim();
    if (!targetUrl) {
      throw new Error("No Google Sheet URL configured.");
    }
    const res = await fetch("/api/sheets/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scriptUrl: targetUrl,
        profiles: profilesOverride ?? store.profiles,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to sync to Google Sheet.");
    }
    setStore((prev) => ({
      ...prev,
      lastSheetSyncAt: data.syncedAt || new Date().toISOString(),
    }));
    return { sheetTitle: data.sheetTitle, workoutRows: data.workoutRows };
  };

  const handlePullFromSheet = async (urlOverride?: string) => {
    const targetUrl = (urlOverride ?? store.sheetSyncUrl ?? "").trim();
    if (!targetUrl) {
      throw new Error("No Google Sheet URL configured.");
    }
    const res = await fetch("/api/sheets/pull", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scriptUrl: targetUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Failed to load from Google Sheet.");
    }

    const rawProfiles: Partial<UserProfile>[] = Array.isArray(data.profiles)
      ? data.profiles
      : data.profile
      ? [data.profile]
      : [];

    const normalizedProfiles = rawProfiles.map((p) => normalizeProfile(p));

    if (normalizedProfiles.length > 0) {
      setStore((prev) => ({
        ...prev,
        profiles: normalizedProfiles,
        activeProfileId: normalizedProfiles.some((p) => p.id === prev.activeProfileId)
          ? prev.activeProfileId
          : normalizedProfiles[0].id,
        lastSheetSyncAt: new Date().toISOString(),
      }));
    }
    return { sheetTitle: data.sheetTitle, count: normalizedProfiles.length };
  };

  const handleWorkoutSaved = () => {
    setActiveTab("dashboard");
    if (store.autoSyncSheet && store.sheetSyncUrl) {
      window.setTimeout(() => {
        const latest = loadStore();
        handlePushToSheet(latest.sheetSyncUrl, latest.profiles).catch(() => {
          // Silent background retry failure; user can manual push in settings
        });
      }, 150);
    }
  };

  const baseNavLabel =
    APP_NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? "IronPulse";
  const planSubLabel =
    PLAN_SUB_ITEMS.find((sub) => sub.id === planSubTab)?.label ?? "";
  const currentNavLabel =
    activeTab === "plan" && planSubLabel
      ? `${baseNavLabel} · ${planSubLabel}`
      : baseNavLabel;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {/* Clean Single-Row Top Bar (<= 52px) */}
      <header className="sticky top-0 z-30 h-[52px] bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800/60">
        <div className="max-w-5xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              IronPulse
            </span>
            <span className="hidden sm:inline text-zinc-600 px-1" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-sm font-medium text-zinc-400 truncate">
              {currentNavLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setBackupModalOpen(true)}
            aria-label="Open profiles and Google Sheets settings"
            className="min-h-[40px] px-3 flex items-center gap-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800/90 text-xs font-medium text-zinc-200 transition-colors max-w-[190px] shrink-0"
          >
            {store.sheetSyncUrl ? (
              <FileSpreadsheet className="w-3.5 h-3.5 text-lime-400 shrink-0" />
            ) : (
              <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            )}
            <span className="truncate">{activeProfile.name}</span>
          </button>
        </div>
      </header>

      {/* Universal Slide-Out Hamburger Drawer */}
      <AppDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeTab={activeTab}
        planSubTab={planSubTab}
        onSelectTab={setActiveTab}
        onSelectPlanSubTab={(sub) => {
          setPlanSubTab(sub);
          setActiveTab("plan");
        }}
        profiles={store.profiles}
        activeProfile={activeProfile}
        onSelectProfile={handleSelectProfile}
        onOpenBackup={() => setBackupModalOpen(true)}
        sheetConnected={Boolean(store.sheetSyncUrl)}
      />

      {/* Offline / DB Error Banner */}
      {dbError && (
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 pt-5">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-sm text-amber-200">
            <div className="flex items-center gap-2.5">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>{dbError}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchExercises(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === "workout" && (
          <ActiveWorkoutTab
            profile={activeProfile}
            exercises={exercises}
            exerciseMap={exerciseMap}
            onUpdateProfile={updateProfile}
            onOpenDemo={setDemoExercise}
            onWorkoutSaved={handleWorkoutSaved}
          />
        )}

        {activeTab === "plan" && (
          <RoutinePlannerTab
            profile={activeProfile}
            subTab={planSubTab}
            onChangeSubTab={setPlanSubTab}
            exercises={exercises}
            exerciseMap={exerciseMap}
            dbLoading={dbLoading}
            onUpdateProfile={updateProfile}
            onOpenDemo={setDemoExercise}
            onStartDayWorkout={handleStartDayWorkout}
          />
        )}

        {activeTab === "diet" && (
          <DietNutritionTab
            profile={activeProfile}
            onUpdateProfile={updateProfile}
          />
        )}

        {activeTab === "guide" && <TrainingGuideTab />}

        {activeTab === "dashboard" && (
          <DashboardTab
            profile={activeProfile}
            exerciseMap={exerciseMap}
            onUpdateProfile={updateProfile}
          />
        )}

        {activeTab === "coach" && (
          <AiCoachTab
            profile={activeProfile}
            onUpdateProfile={updateProfile}
          />
        )}

        {activeTab === "gear" && (
          <InjuriesGearTab
            profile={activeProfile}
            exercises={exercises}
            onUpdateProfile={updateProfile}
            onOpenBackup={() => setBackupModalOpen(true)}
          />
        )}
      </main>

      {/* Reusable Animated Form Demo Modal */}
      <FormDemoModal
        exercise={demoExercise}
        onClose={() => setDemoExercise(null)}
      />

      {/* Multi-Profile, Google Sheets DB & Backup Modal */}
      <ProfileBackupModal
        isOpen={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        profiles={store.profiles}
        activeProfile={activeProfile}
        sheetSyncUrl={store.sheetSyncUrl ?? ""}
        autoSyncSheet={store.autoSyncSheet ?? true}
        lastSheetSyncAt={store.lastSheetSyncAt}
        onSelectProfile={handleSelectProfile}
        onAddProfile={handleAddProfile}
        onRenameProfile={handleRenameProfile}
        onDeleteProfile={handleDeleteProfile}
        onSetUnit={handleSetUnit}
        onImportProfileData={handleImportProfileData}
        onSaveSheetConfig={handleSaveSheetConfig}
        onPushToSheet={handlePushToSheet}
        onPullFromSheet={handlePullFromSheet}
        exerciseMap={exerciseMap}
      />
    </div>
  );
}
