import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { LogIn, RefreshCw, WifiOff } from "lucide-react";
import { getScriptUrl, isSignedIn, onSessionChange, signIn, signOut, clearScriptFromUrl, readScriptFromUrl, takeSessionFromUrl } from "../data/bridge";
import { forgetSynced } from "../data/sync";
import { rotationOutOfDate, withRotation } from "../planning/rotation";
import { buildDemoStore } from "../demo/profile";
import { setDemo } from "../demo/mode";
import { useSheetSync } from "../hooks/useSheetSync";
import { SignInWait, Welcome } from "../pages/welcome/Welcome";
import {
  AppStore,
  ExerciseDBItem,
  FitnessGoal,
  PlanSubTab,
  RoutineDay,
  TabId,
  UserProfile,
  WeightUnit,
} from "../types";
import { applyTrainingImport } from "../data/trainingFile";
import { classifyExerciseBlock, getDefaultRestForBlock } from "../catalogue/blocks";
import { loadExerciseDatabase } from "../catalogue/load";
import {
  createBlankProfile,
  getPhaseForWeek,
  loadStore,
  normalizeProfile,
  reconcileRoutineWithDb,
  saveStore,
  uid,
} from "../data/storage";
import { clearTraining } from "../planning/weeks";
import { NAV, TopBar } from "../components/frame";
import { Button, GuideNavProvider, GuideTarget, PageInfoProvider, Spinner, ToastProvider } from "../components/ui";
import type { AppLink } from "../content/guidePlan";
// The Guide and its articles load only when opened.
const TrainingGuideTab = lazy(() => import("../pages/guide/TrainingGuideTab"));
import { FormDemoModal } from "../components/FormDemoModal";
import { ProfileBackupModal } from "../components/ProfileBackupModal";
import { PlanBuilder } from "../pages/plan/PlanBuilder";
import { ActiveWorkoutTab } from "../pages/workout/ActiveWorkoutTab";
import { DashboardTab } from "../pages/progress/DashboardTab";
import { AiCoachTab } from "../pages/coach/AiCoachTab";
import { buildWatchPlan, samePlan } from "../training/watchPlan";

export default function App() {
  const [store, setStore] = useState<AppStore>(() => loadStore());
  const [activeTab, setActiveTab] = useState<TabId>("plan");
  const [planSubTab, setPlanSubTab] = useState<PlanSubTab | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [exercises, setExercises] = useState<ExerciseDBItem[]>([]);
  const [dbError, setDbError] = useState<string | null>(null);
  const [demoExercise, setDemoExercise] = useState<ExerciseDBItem | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  // Signed in through the user's own sheet (see data/bridge.ts), or trying the demo.
  const [signedIn, setSignedIn] = useState(() => {
    takeSessionFromUrl();
    return isSignedIn() && !!getScriptUrl();
  });
  // Opened from Settings → Open on your phone: a script address to confirm on the welcome page (if it's new here).
  const [linkedScript] = useState(() => {
    const u = readScriptFromUrl();
    if (u && u !== getScriptUrl() && !signedIn) return u;
    clearScriptFromUrl();
    return null;
  });
  // Demo: sample data in memory only. Nothing is saved to this device or a sheet (src/demo/).
  const [demo, setDemoOn] = useState(false);
  // Shown while the browser goes to the script to sign in again (it can take a few seconds to start).
  const [signingIn, setSigningIn] = useState(false);
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setSigningIn(false); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  const [welcomeView, setWelcomeView] = useState<"home" | "setup">("home");
  // Once in, stay in for this visit: a session that runs out mid-workout shows a banner instead of locking the app.
  const [unlocked, setUnlocked] = useState(() => signedIn);
  const [sessionEnded, setSessionEnded] = useState(false);
  useEffect(() => onSessionChange(() => {
    const now = isSignedIn() && !!getScriptUrl();
    setSignedIn(now);
    if (now) setUnlocked(true);
    else setSessionEnded(true);
  }), []);

  /** For changes the user makes: marks them for the next sync. */
  const changeStore = useCallback((fn: (prev: AppStore) => AppStore) => {
    setStore((prev) => {
      const next = fn(prev);
      return next.profiles !== prev.profiles ? { ...next, dirtyAt: new Date().toISOString() } : next;
    });
  }, []);
  const { state: syncState, syncNow } = useSheetSync(store, setStore, signedIn && !demo);

  const exerciseMap = useMemo(() => {
    const map = new Map<string, ExerciseDBItem>();
    exercises.forEach((ex) => map.set(ex.id, ex));
    return map;
  }, [exercises]);

  // Keep each plan's weekly rotation in step with its phase days, equipment, level and injuries (planning/rotation.ts).
  useEffect(() => {
    if (!exercises.length || !store.profiles.some(rotationOutOfDate)) return;
    changeStore((prev) => {
      const profiles = prev.profiles.map((p) => withRotation(p, exercises));
      return profiles.some((p, i) => p !== prev.profiles[i]) ? { ...prev, profiles } : prev;
    });
  }, [store.profiles, exercises, changeStore]);

  // With the Watch shortcut on, keep the sessions it can start in the profile, so they reach the sheet (training/watchPlan.ts).
  useEffect(() => {
    if (!exercises.length || !store.profiles.some((p) => p.watchShortcut)) return;
    changeStore((prev) => {
      let changed = false;
      const profiles = prev.profiles.map((p) => {
        if (!p.watchShortcut) return p;
        const plan = buildWatchPlan(p, exerciseMap);
        if (samePlan(p.watchPlan, plan)) return p;
        changed = true;
        return { ...p, watchPlan: plan };
      });
      return changed ? { ...prev, profiles } : prev;
    });
  }, [store.profiles, exercises, exerciseMap, changeStore]);

  const activeProfile = useMemo(() => {
    return (
      store.profiles.find((p) => p.id === store.activeProfileId) ??
      store.profiles[0]
    );
  }, [store.profiles, store.activeProfileId]);

  useEffect(() => {
    if (!demo) saveStore(store);
  }, [store, demo]);

  const fetchExercises = async (force = false) => {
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
          quarterPlan: p.quarterPlan.phaseRoutines
            ? {
                ...p.quarterPlan,
                phaseRoutines: Object.fromEntries(Object.entries(p.quarterPlan.phaseRoutines).map(([k, d]) => [k, reconcileRoutineWithDb(d, map)])),
              }
            : p.quarterPlan,
        })),
      }));
    } catch (err) {
      setDbError(
        err instanceof Error
          ? err.message
          : "Offline — unable to load exercise database."
      );
    } finally {
    }
  };

  useEffect(() => {
    fetchExercises(false);
  }, []);

  const updateProfile = (updater: (prev: UserProfile) => UserProfile) => {
    changeStore((prev) => ({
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

  const handleAddProfile = (name: string, age: number, goals: FitnessGoal[]) => {
    const created = createBlankProfile(name, age, goals);
    changeStore((prev) => ({
      ...prev,
      activeProfileId: created.id,
      profiles: [...prev.profiles, created],
    }));
  };

  const handleRenameProfile = (id: string, newName: string) => {
    changeStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === id ? { ...p, name: newName } : p
      ),
    }));
  };

  const handleDeleteProfile = (id: string) => {
    changeStore((prev) => {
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

  /** Start a profile's training log again: no logged workouts, no session in progress, no test-day results.
   *  The plan, profile, chat and Apple Watch data stay. The sheet marks the workouts deleted on the next save. */
  const handleClearWorkouts = (id: string) => {
    changeStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === id ? clearTraining(p) : p)),
    }));
  };

  const handleSetUnit = (unit: WeightUnit) => {
    updateProfile((prev) => ({ ...prev, unit }));
  };

  /** Device backup (JSON): replaces the profile's data with the backup's. */
  const handleImportProfileData = (imported: Partial<UserProfile>) => {
    updateProfile((prev) => {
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

  const enterDemo = () => {
    setDemo(true);
    setDemoOn(true);
    setStore(buildDemoStore());
    setActiveTab("plan");
    setPlanSubTab(null);
    setUnlocked(true);
    window.scrollTo({ top: 0 });
  };

  /** Back to this device's own data (if any) and the landing page, or straight to setup. */
  const leaveDemo = (toSetup: boolean) => {
    setDemo(false);
    setDemoOn(false);
    setStore(loadStore());
    setBackupModalOpen(false);
    setNavOpen(false);
    setWelcomeView(toSetup ? "setup" : "home");
    setUnlocked(signedIn);
    window.scrollTo({ top: 0 });
  };

  const handleSignOut = (clearDevice: boolean) => {
    if (demo) return leaveDemo(false);
    signOut();
    setBackupModalOpen(false);
    setUnlocked(false);
    setSessionEnded(false);
    if (clearDevice) {
      forgetSynced();
      localStorage.removeItem("ironpulse_app_store_v1");
      setStore(loadStore());
    }
  };

  // Progress opens on its overview, except straight after a saved session: then on History.
  const [progressView, setProgressView] = useState<"history" | null>(null);
  const handleWorkoutSaved = () => {
    setProgressView("history");
    setActiveTab("dashboard");
    window.scrollTo({ top: 0 });
    window.setTimeout(syncNow, 150);
  };

  const selectTab = (tab: TabId) => {
    setProgressView(null);
    setActiveTab(tab);
    setNavOpen(false);
    setInfoOpen(false);
    window.scrollTo({ top: 0 });
  };
  // Any Term in the app can open the Guide at an article, section or glossary entry.
  const [guideTarget, setGuideTarget] = useState<(GuideTarget & { at: number }) | null>(null);
  const openGuide = useCallback((t: GuideTarget) => {
    setGuideTarget({ ...t, at: Date.now() });
    setActiveTab("guide");
    setNavOpen(false);
    setInfoOpen(false);
    window.scrollTo({ top: 0 });
  }, []);
  // "In your plan" links in the Guide go back into the app.
  const openAppLink = (to: AppLink) => {
    if (to.tab === "plan") setPlanSubTab(to.sub);
    selectTab(to.tab);
  };
  const currentNavLabel = NAV.find((item) => item.id === activeTab)?.label ?? "IronPulse";
  const planWeeks = 12;
  const profileMeta = `Week ${activeProfile.quarterPlan.currentWeek} of ${planWeeks} · ${getPhaseForWeek(activeProfile.quarterPlan, activeProfile.quarterPlan.currentWeek).name}`;

  // On a device's first sync there's no sheet data here yet, so the pages wait behind a loading card.
  // Later syncs run in the background and only show "Syncing" in the top bar.
  const firstLoad = signedIn && !demo && !store.lastSheetSyncAt && syncState.status !== "error" && syncState.status !== "offline";
  const loadingPage = (
    <div className="ip-loading-page">
      <div className="ip-loading-card">
        <Spinner size="lg" label="Loading your training" quiet />
        <h2>Loading your training</h2>
        <p>Getting your plan and workouts from your Google Sheet. This takes a few seconds the first time on a device.</p>
      </div>
    </div>
  );
  const wrapped = (node: React.ReactNode) => <div className="ip-body"><div className="ip-page">{firstLoad ? loadingPage : node}</div></div>;

  if (!unlocked) {
    return (
      <Welcome
        key={welcomeView}
        startAt={welcomeView}
        sessionEnded={sessionEnded}
        onDemo={enterDemo}
        linkedScript={linkedScript}
      />
    );
  }

  return (
    <ToastProvider>
    <PageInfoProvider value={{ open: infoOpen, setOpen: setInfoOpen }}>
    <GuideNavProvider value={openGuide}>
    <div className="ip-app ip-app--auto">
      <TopBar
        active={activeTab}
        title={currentNavLabel}
        navOpen={navOpen}
        setNavOpen={setNavOpen}
        planSub={planSubTab}
        onSelect={(tab) => { if (tab === "plan") setPlanSubTab(null); selectTab(tab); }}
        onSelectPlanSub={(sub) => { setPlanSubTab(sub); selectTab("plan"); }}
        profileName={activeProfile.name}
        profileMeta={profileMeta}
        onOpenProfile={() => setBackupModalOpen(true)}
        onSignOut={() => handleSignOut(false)}
        signOutLabel={demo ? "Leave demo" : "Sign out"}
        syncing={syncState.status === "syncing" && !firstLoad}
        demo={demo ? { onSetup: () => leaveDemo(true) } : undefined}
      />

      {signingIn && <SignInWait />}
      {!signedIn && !demo && (
        <div style={{ padding: "16px var(--space-8) 0" }}>
          <div className="ip-callout ip-callout-caution" style={{ alignItems: "center", justifyContent: "space-between" }}>
            <span>Your session ended, so changes are only saved on this device for now.</span>
            <Button size="sm" icon={LogIn} onClick={() => { signIn(); setSigningIn(true); }}>Sign in</Button>
          </div>
        </div>
      )}
      {signedIn && (syncState.status === "error" || syncState.status === "offline") && (
        <div style={{ padding: "16px var(--space-8) 0" }}>
          <div className="ip-callout ip-callout-caution" style={{ alignItems: "center", justifyContent: "space-between" }}>
            <span className="ip-hstack"><WifiOff className="ip-icon" />{syncState.status === "offline" ? "Offline: changes are saved on this device and will go to your sheet later." : `Couldn't save to your sheet: ${syncState.message}`}</span>
            <Button size="sm" icon={RefreshCw} onClick={syncNow}>Try again</Button>
          </div>
        </div>
      )}

      {dbError && (
        <div style={{ padding: "16px var(--space-8) 0" }}>
          <div className="ip-callout ip-callout-caution" style={{ alignItems: "center", justifyContent: "space-between" }}>
            <span className="ip-hstack"><WifiOff className="ip-icon" />{dbError}</span>
            <Button size="sm" icon={RefreshCw} onClick={() => fetchExercises(true)}>Retry</Button>
          </div>
        </div>
      )}

      {activeTab === "workout" && wrapped(
        <ActiveWorkoutTab
          profile={activeProfile}
          exercises={exercises}
          exerciseMap={exerciseMap}
          onUpdateProfile={updateProfile}
          onOpenDemo={setDemoExercise}
          onWorkoutSaved={handleWorkoutSaved}
        />
      )}

      {activeTab === "plan" && wrapped(
        <PlanBuilder
          profile={activeProfile}
          step={planSubTab}
          onStep={setPlanSubTab}
          exercises={exercises}
          exerciseMap={exerciseMap}
          onUpdateProfile={updateProfile}
          onOpenDemo={setDemoExercise}
          onStartDayWorkout={handleStartDayWorkout}
          onPlanSet={() => { setActiveTab("workout"); window.scrollTo({ top: 0 }); }}
        />
      )}


      {activeTab === "guide" && wrapped(<Suspense fallback={null}><TrainingGuideTab profile={activeProfile} target={guideTarget} onApp={openAppLink} /></Suspense>)}

      {activeTab === "dashboard" && wrapped(
        <DashboardTab key={activeProfile.id} profile={activeProfile} onUpdateProfile={updateProfile} initialView={progressView} />
      )}

      {activeTab === "coach" && wrapped(<AiCoachTab profile={activeProfile} onUpdateProfile={updateProfile} />)}


      <FormDemoModal exercise={demoExercise} onClose={() => setDemoExercise(null)} />

      <ProfileBackupModal
        isOpen={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        profiles={store.profiles}
        activeProfile={activeProfile}
        sheet={store.sheet}
        signedIn={signedIn}
        syncState={syncState}
        dirty={!!store.dirtyAt}
        lastSheetSyncAt={store.lastSheetSyncAt}
        onSyncNow={syncNow}
        onSignOut={handleSignOut}
        onSelectProfile={handleSelectProfile}
        onAddProfile={handleAddProfile}
        onRenameProfile={handleRenameProfile}
        onDeleteProfile={handleDeleteProfile}
        onClearWorkouts={handleClearWorkouts}
        onSetUnit={handleSetUnit}
        onImportProfileData={handleImportProfileData}
        onApplyTrainingImport={(imp) => updateProfile((prev) => applyTrainingImport(prev, imp))}
        onSetWatchShortcut={(on) => updateProfile((prev) => (on ? { ...prev, watchShortcut: true } : { ...prev, watchShortcut: false, watchPlan: undefined }))}
        exerciseMap={exerciseMap}
      />
    </div>
    </GuideNavProvider>
    </PageInfoProvider>
    </ToastProvider>
  );
}
