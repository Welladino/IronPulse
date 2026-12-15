import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KeyRound, LogIn, RefreshCw, WifiOff, X } from "lucide-react";
import { getScriptUrl, isSignedIn, onSessionChange, pingScript, signIn, signOut, takeSessionFromUrl } from "./lib/bridge";
import { forgetSynced } from "./lib/sync";
import { buildDemoStore } from "./demo/profile";
import { setDemo } from "./demo/mode";
import { useSheetSync } from "./lib/useSheetSync";
import { Welcome } from "./components/Welcome/Welcome";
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
import { applyTrainingImport } from "./lib/trainingFile";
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
import { NAV, TopBar } from "./components/AppFrame";
import { Button, GuideNavProvider, GuideTarget, PageInfoProvider, PanelLayout, ToastProvider } from "./components/ui";
import type { AppLink } from "./lib/guidePlan";
// The Guide and its articles load only when opened.
const TrainingGuideTab = lazy(() => import("./components/TrainingGuideTab"));
import { FormDemoModal } from "./components/FormDemoModal";
import { ProfileBackupModal } from "./components/ProfileBackupModal";
import { GeminiKeyForm } from "./components/GeminiKey/GeminiKeyForm";
import { SignInCode } from "./components/SignInCode/SignInCode";
import { PlanBuilder } from "./components/Plan/PlanBuilder";
import { ActiveWorkoutTab } from "./components/ActiveWorkoutTab";
import { DashboardTab } from "./components/DashboardTab";
import { AiCoachTab } from "./components/AiCoachTab";

export default function App() {
  const [store, setStore] = useState<AppStore>(() => loadStore());
  const [activeTab, setActiveTab] = useState<TabId>("workout");
  const [planSubTab, setPlanSubTab] = useState<PlanSubTab>("you");
  const [navOpen, setNavOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [exercises, setExercises] = useState<ExerciseDBItem[]>([]);
  const [dbError, setDbError] = useState<string | null>(null);
  const [demoExercise, setDemoExercise] = useState<ExerciseDBItem | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);

  // Signed in through the user's own sheet (see lib/bridge.ts), or trying the demo.
  const [signedIn, setSignedIn] = useState(() => {
    takeSessionFromUrl();
    return isSignedIn() && !!getScriptUrl();
  });
  // Demo: sample data in memory only. Nothing is saved to this device or a sheet (src/demo/).
  const [demo, setDemoOn] = useState(false);
  // The demo bar and the top bar stay pinned together: everything pinned under the top bar moves down by the demo bar's height.
  const demoBarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const el = demoBarRef.current;
    if (!demo || !el) { root.style.removeProperty("--demo-h"); return; }
    const set = () => root.style.setProperty("--demo-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.removeProperty("--demo-h"); };
  }, [demo]);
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

  // Whether the user's script has a Gemini key. Asked once per visit after sign-in; null until the script answers.
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [keyBannerHidden, setKeyBannerHidden] = useState(false);
  /** The "use a code" sign-in panel in the session-ended banner. */
  const [codeOpen, setCodeOpen] = useState(false);
  useEffect(() => {
    const url = getScriptUrl();
    if (!signedIn || demo || !url || hasKey !== null) return;
    let live = true;
    pingScript(url).then((r) => { if (live) setHasKey(r.hasKey); }).catch(() => { /* offline: ask again next visit */ });
    return () => { live = false; };
  }, [signedIn, demo, hasKey]);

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
    const created = createBlankProfile(name, age, goals.length ? goals : ["Hypertrophy"]);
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
    setActiveTab("workout");
    setPlanSubTab("you");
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

  const handleImportOld = (profiles: UserProfile[]) => {
    changeStore((prev) => ({ ...prev, profiles, activeProfileId: profiles[0].id }));
  };

  const handleWorkoutSaved = () => {
    setActiveTab("dashboard");
    window.setTimeout(syncNow, 150);
  };

  const selectTab = (tab: TabId) => {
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

  const wrapped = (node: React.ReactNode) => <PanelLayout>{node}</PanelLayout>;

  if (!unlocked) {
    return (
      <Welcome
        key={welcomeView}
        startAt={welcomeView}
        oldSheetUrl={store.sheetSyncUrl}
        sessionEnded={sessionEnded}
        onImportOld={handleImportOld}
        onDemo={enterDemo}
      />
    );
  }

  return (
    <ToastProvider>
    <PageInfoProvider value={{ open: infoOpen, setOpen: setInfoOpen }}>
    <GuideNavProvider value={openGuide}>
    <div className="ip-app ip-app--auto">
      {demo && (
        <div ref={demoBarRef} className="ip-demo-bar" role="status">
          <b>Demo</b><span>Sample data. Nothing is saved, and AI answers are pre-written.</span>
          <button type="button" onClick={() => leaveDemo(true)}>Set up your own</button>
          <button type="button" onClick={() => leaveDemo(false)}>Leave demo</button>
        </div>
      )}
      <TopBar
        active={activeTab}
        title={currentNavLabel}
        navOpen={navOpen}
        setNavOpen={setNavOpen}
        planSub={planSubTab}
        onSelect={selectTab}
        onSelectPlanSub={(sub) => { setPlanSubTab(sub); selectTab("plan"); }}
        profileName={activeProfile.name}
        profileMeta={profileMeta}
        onOpenProfile={() => setBackupModalOpen(true)}
        onSignOut={() => handleSignOut(false)}
        signOutLabel={demo ? "Leave demo" : "Sign out"}
      />

      {!signedIn && !demo && (
        <div style={{ padding: "16px var(--space-8) 0" }}>
          <div className="ip-callout ip-callout-caution" style={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
            <span>Your session ended, so changes are only saved on this device for now.</span>
            <span className="ip-hstack">
              <Button size="sm" variant="ghost" aria-expanded={codeOpen} onClick={() => setCodeOpen((o) => !o)}>Use a code</Button>
              <Button size="sm" icon={LogIn} onClick={() => signIn()}>Sign in</Button>
            </span>
            {codeOpen && <div style={{ flexBasis: "100%" }}><SignInCode /></div>}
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

      {signedIn && !demo && hasKey === false && !keyBannerHidden && (
        <div style={{ padding: "16px var(--space-8) 0" }}>
          <section className="ip-gk-banner" aria-label="Add your Gemini key">
            <div className="ip-gk-banner-head">
              <div>
                <h2 className="ip-hstack"><KeyRound className="ip-icon" aria-hidden />Last step: add your Gemini key</h2>
                <p>The AI coach and plan builder use your own free Gemini key. Paste it here and it's saved in your sheet's script.</p>
              </div>
              <Button size="sm" variant="ghost" icon={X} onClick={() => setKeyBannerHidden(true)}>Later</Button>
            </div>
            <GeminiKeyForm onSaved={() => setHasKey(true)} />
          </section>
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
        />
      )}


      {activeTab === "guide" && wrapped(<Suspense fallback={null}><TrainingGuideTab profile={activeProfile} target={guideTarget} onApp={openAppLink} /></Suspense>)}

      {activeTab === "dashboard" && wrapped(
        <DashboardTab profile={activeProfile} onUpdateProfile={updateProfile} />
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
        hasKey={hasKey}
        onKeySaved={() => setHasKey(true)}
        syncState={syncState}
        dirty={!!store.dirtyAt}
        lastSheetSyncAt={store.lastSheetSyncAt}
        onSyncNow={syncNow}
        onSignOut={handleSignOut}
        onSelectProfile={handleSelectProfile}
        onAddProfile={handleAddProfile}
        onRenameProfile={handleRenameProfile}
        onDeleteProfile={handleDeleteProfile}
        onSetUnit={handleSetUnit}
        onImportProfileData={handleImportProfileData}
        onApplyTrainingImport={(imp) => updateProfile((prev) => applyTrainingImport(prev, imp))}
        exerciseMap={exerciseMap}
      />
    </div>
    </GuideNavProvider>
    </PageInfoProvider>
    </ToastProvider>
  );
}
