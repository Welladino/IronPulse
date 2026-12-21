/* The demo's sample athlete, "Alex (demo)": a three-day routine, six weeks of training,
 * Apple Watch data, a knee note and a short coach chat. Built fresh in memory each time. */
import { AppStore, ChatMessage, HealthData, LoggedWorkout, PlannedExercise, RoutineDay, SessionExercise, TestDayPlan, UserProfile } from "../types";
import { calculateVolume, createBlankProfile } from "../data/storage";
import { isoDate, nextMonday } from "../planning/weeks";
import { syncPhases } from "../planning/phases";
import { DEFAULT_TESTING, testRoutineDay } from "../planning/testDays";
import { DEMO_CHAT } from "./coach";

/** The demo's test days, as the AI might plan them: a different focus each time, with tests coming back later. */
const DEMO_TEST_DAYS: Record<string, TestDayPlan> = {
  "1": { focus: "Strength and fitness", why: "A starting point for your main lifts and how long you can keep going.", tests: ["squat5", "press5", "hinge5", "pushups", "plank", "weighin"] },
  "5": { focus: "Mobility", why: "Your left knee gets achy in deep squats, so this checks the ankles and hips around it.", tests: ["ankle", "thomas", "hips9090", "pushups", "plank", "weighin"] },
  "8": { focus: "Strength", why: "A new phase starts, so the lifts are tested again against week 1.", tests: ["squat5", "press5", "hinge5", "hang", "weighin"] },
  "11": { focus: "Mobility and flexibility", why: "The last phase: see whether the ankle and hip work paid off.", tests: ["ankle", "thomas", "hips9090", "toetouch", "slr", "hang"] },
};

type Lift = { id: string; name: string; block: PlannedExercise["block"]; muscles: string[]; equipment: string; sets: number; reps: string; rest: number; start: number; step: number; repsDone: number;
  /** Timed work (cardio, stretches): logged in seconds, with no weight. */
  secs?: number;
  /** Another track's warm-up or finisher inside this session (the stretching finisher on Pull and Legs). */
  addon?: { section: "warmup" | "finisher"; track: string } };

const STRETCH_FINISHER = { section: "finisher" as const, track: "Stretching & PNF" };

const PUSH: Lift[] = [
  { id: "Barbell_Bench_Press_-_Medium_Grip", name: "Barbell Bench Press - Medium Grip", block: "Compound", muscles: ["chest", "triceps", "shoulders"], equipment: "barbell", sets: 4, reps: "6-8", rest: 120, start: 65, step: 2.5, repsDone: 8 },
  { id: "Incline_Dumbbell_Press", name: "Incline Dumbbell Press", block: "Compound", muscles: ["chest", "shoulders"], equipment: "dumbbell", sets: 3, reps: "8-10", rest: 90, start: 20, step: 1, repsDone: 10 },
  { id: "Side_Lateral_Raise", name: "Side Lateral Raise", block: "Targeted Isolation", muscles: ["shoulders"], equipment: "dumbbell", sets: 3, reps: "12-15", rest: 60, start: 8, step: 0.5, repsDone: 14 },
  { id: "Triceps_Pushdown", name: "Triceps Pushdown", block: "Targeted Isolation", muscles: ["triceps"], equipment: "cable", sets: 3, reps: "12-15", rest: 60, start: 22.5, step: 1, repsDone: 13 },
];
const PULL: Lift[] = [
  { id: "Wide-Grip_Lat_Pulldown", name: "Wide-Grip Lat Pulldown", block: "Compound", muscles: ["lats", "biceps"], equipment: "cable", sets: 4, reps: "8-12", rest: 90, start: 50, step: 2.5, repsDone: 10 },
  { id: "Seated_Cable_Rows", name: "Seated Cable Rows", block: "Compound", muscles: ["middle back", "lats"], equipment: "cable", sets: 3, reps: "10-12", rest: 90, start: 45, step: 2.5, repsDone: 11 },
  { id: "Face_Pull", name: "Face Pull", block: "Targeted Isolation", muscles: ["shoulders", "traps"], equipment: "cable", sets: 3, reps: "15", rest: 60, start: 15, step: 1, repsDone: 15 },
  { id: "Dumbbell_Bicep_Curl", name: "Dumbbell Bicep Curl", block: "Targeted Isolation", muscles: ["biceps"], equipment: "dumbbell", sets: 3, reps: "10-12", rest: 60, start: 10, step: 0.5, repsDone: 11 },
  { id: "Seated_Hamstring", name: "Seated Hamstring", block: "Flexibility", muscles: ["hamstrings"], equipment: "body only", sets: 2, reps: "45s", rest: 15, start: 0, step: 0, repsDone: 0, secs: 45, addon: STRETCH_FINISHER },
];
const LEGS: Lift[] = [
  { id: "Barbell_Full_Squat", name: "Barbell Full Squat", block: "Compound", muscles: ["quadriceps", "glutes"], equipment: "barbell", sets: 4, reps: "6-8", rest: 150, start: 80, step: 2.5, repsDone: 7 },
  { id: "Romanian_Deadlift", name: "Romanian Deadlift", block: "Compound", muscles: ["hamstrings", "glutes", "lower back"], equipment: "barbell", sets: 3, reps: "8-10", rest: 120, start: 70, step: 2.5, repsDone: 9 },
  { id: "Leg_Press", name: "Leg Press", block: "Compound", muscles: ["quadriceps"], equipment: "machine", sets: 3, reps: "10-12", rest: 90, start: 140, step: 5, repsDone: 11 },
  { id: "Seated_Leg_Curl", name: "Seated Leg Curl", block: "Targeted Isolation", muscles: ["hamstrings"], equipment: "machine", sets: 3, reps: "12-15", rest: 60, start: 35, step: 1, repsDone: 13 },
  { id: "Lying_Glute", name: "Lying Glute", block: "Flexibility", muscles: ["glutes"], equipment: "body only", sets: 2, reps: "45s", rest: 15, start: 0, step: 0, repsDone: 0, secs: 45, addon: STRETCH_FINISHER },
];
// Saturday's cardio, away from the gym: a run, then bodyweight work.
const RUN: Lift[] = [
  { id: "Trail_Running_Walking", name: "Trail Running/Walking", block: "Stamina & Cardio", muscles: ["quadriceps"], equipment: "body only", sets: 1, reps: "25 min", rest: 60, start: 0, step: 0, repsDone: 0, secs: 1500 },
  { id: "Bodyweight_Squat", name: "Bodyweight Squat", block: "Stamina & Cardio", muscles: ["quadriceps"], equipment: "body only", sets: 3, reps: "20", rest: 45, start: 0, step: 0, repsDone: 20 },
  { id: "Pushups", name: "Pushups", block: "Stamina & Cardio", muscles: ["chest"], equipment: "body only", sets: 3, reps: "12-15", rest: 45, start: 0, step: 0, repsDone: 14 },
];
// Monday's cardio and stretching: their own sessions on the same day as Push, to show tracks sharing a day.
const CARDIO: Lift[] = [
  { id: "Bicycling_Stationary", name: "Bicycling, Stationary", block: "Stamina & Cardio", muscles: ["quadriceps"], equipment: "machine", sets: 1, reps: "15 min", rest: 60, start: 0, step: 0, repsDone: 0, secs: 900 },
  { id: "Rowing_Stationary", name: "Rowing, Stationary", block: "Stamina & Cardio", muscles: ["quadriceps", "middle back"], equipment: "machine", sets: 4, reps: "1 min", rest: 90, start: 0, step: 0, repsDone: 0, secs: 60 },
];
const STRETCH: Lift[] = [
  { id: "Cat_Stretch", name: "Cat Stretch", block: "Flexibility", muscles: ["lower back"], equipment: "body only", sets: 2, reps: "45s", rest: 15, start: 0, step: 0, repsDone: 0, secs: 45 },
  { id: "Worlds_Greatest_Stretch", name: "World's Greatest Stretch", block: "Flexibility", muscles: ["hamstrings"], equipment: "body only", sets: 2, reps: "45s", rest: 15, start: 0, step: 0, repsDone: 0, secs: 45 },
  { id: "Kneeling_Hip_Flexor", name: "Kneeling Hip Flexor", block: "Flexibility", muscles: ["quadriceps"], equipment: "body only", sets: 2, reps: "45s", rest: 15, start: 0, step: 0, repsDone: 0, secs: 45 },
  { id: "Shoulder_Stretch", name: "Shoulder Stretch", block: "Flexibility", muscles: ["shoulders"], equipment: "body only", sets: 2, reps: "30s", rest: 15, start: 0, step: 0, repsDone: 0, secs: 30 },
  { id: "Childs_Pose", name: "Child's Pose", block: "Flexibility", muscles: ["lower back"], equipment: "body only", sets: 1, reps: "60s", rest: 15, start: 0, step: 0, repsDone: 0, secs: 60 },
];

const DAYS: { id: string; name: string; focus: string; weekday: number; track: string; lifts: Lift[] }[] = [
  { id: "demo_push", name: "Push A", focus: "Chest, shoulders and triceps", weekday: 0, track: "Strength & Conditioning", lifts: PUSH },
  { id: "demo_cardio", name: "Cardio · Easy ride + rows", focus: "Steady zone 2, then short rowing efforts", weekday: 0, track: "Stamina & Cardio", lifts: CARDIO },
  { id: "demo_stretch", name: "Stretching · Wind-down", focus: "Hips, back and shoulders after the session", weekday: 0, track: "Stretching & PNF", lifts: STRETCH },
  { id: "demo_pull", name: "Pull A", focus: "Back and biceps", weekday: 2, track: "Strength & Conditioning", lifts: PULL },
  { id: "demo_legs", name: "Legs", focus: "Quads, hamstrings and glutes", weekday: 4, track: "Strength & Conditioning", lifts: LEGS },
  { id: "demo_run", name: "Cardio · Run + bodyweight (no gym)", focus: "An easy run, then squats and push-ups at home", weekday: 5, track: "Stamina & Cardio", lifts: RUN },
];

const round = (n: number, to: number) => Math.round(n / to) * to;
/** Small, repeatable wobble so the history doesn't look machine-made. */
const wobble = (seed: number) => Math.sin(seed * 12.9898) * 0.5 + 0.5;

const WEEKS_DONE = 6;

export function buildDemoStore(): AppStore {
  const start = new Date(nextMonday());
  start.setDate(start.getDate() - 7 * (WEEKS_DONE + 1));
  const at = (week: number, weekday: number, hour: number) => {
    const d = new Date(start);
    d.setDate(d.getDate() + (week - 1) * 7 + weekday);
    d.setHours(hour, 10 + Math.round(wobble(week * 7 + weekday) * 30), 0, 0);
    return d;
  };

  const profile: UserProfile = createBlankProfile("Alex (demo)", 32, ["Hypertrophy", "Strength"]);
  profile.id = "demo_profile";
  profile.experienceLevel = "Intermediate";
  profile.equipment = ["Full Gym"];
  profile.routineDays = DAYS.map<RoutineDay>((d) => ({
    id: d.id,
    dayName: d.name,
    focus: d.focus,
    weekday: d.weekday,
    track: d.track,
    exercises: d.lifts.map((l, i) => ({
      uid: `${d.id}_${i}`,
      exerciseId: l.id,
      exerciseName: l.name,
      block: l.block,
      targetSets: l.sets,
      targetReps: l.reps,
      restSeconds: l.rest,
      transitionRestSeconds: l.rest,
      ...(l.addon ? { section: l.addon.section, track: l.addon.track } : {}),
    })),
  }));
  profile.quarterPlan = {
    ...profile.quarterPlan,
    title: "Strength base",
    currentWeek: WEEKS_DONE + 1,
    startDate: isoDate(start),
    setup: { you: true, tracks: true, calendar: true },
    dayWeekdays: Object.fromEntries(DAYS.map((d) => [d.id, d.weekday])),
    // Test days on: weeks 1, 5, 8 and 11 (the start of each phase), on Tuesday (the first spare day).
    testing: { ...DEFAULT_TESTING, enabled: true, plannedAt: start.toISOString(), days: DEMO_TEST_DAYS },
    // The same push, pull and legs days all 12 weeks, in four phases (the last two weeks lighter),
    // so Routine shows the phase tabs and the 12-week strip. No slots, so the demo's lifts don't rotate
    // and "last time" keeps showing the progression from the history below.
    progression: { mode: "same" },
  };
  // Each kind of day the planner can make:
  // Mon: three sessions (Push, then Cardio at the gym, then Stretching). Tue: test day in test weeks (the first spare day).
  // Wed, Fri: Pull and Legs, each ending with a 5-minute stretching finisher (Stretching is also part of the other sessions).
  // Sat: Cardio on its own, no gym. Sun: rest. Prehab is the warm-up of every session.
  profile.quarterPlan.tracks = (profile.quarterPlan.tracks ?? []).map((t) =>
    t.type === "Strength & Conditioning" ? { ...t, splitStyles: ["Push / Pull / Legs"], days: [0, 2, 4], daysPerWeek: 3 }
    : t.type === "Stamina & Cardio" ? { ...t, scheduleMode: "dedicated_days", days: [0, 5], daysPerWeek: 2, styles: ["Mixed cardio"], awayDays: [5] }
    : t.type === "Stretching & Flexibility" ? { ...t, scheduleMode: "dedicated_days", days: [0], daysPerWeek: 1, styles: ["Slow holds"], alsoEverySession: true, addonWhen: "finisher", addonMinutes: 5 }
    : t);
  profile.quarterPlan = syncPhases(profile.quarterPlan);
  profile.quarterPlan.phaseRoutines = Object.fromEntries(
    profile.quarterPlan.phases.map((ph) => [ph.id, profile.routineDays.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) }))]),
  );
  profile.injuries = [{ id: "demo_knee", area: "Left Knee", severity: "Mild", notes: "Achy after deep squats", active: true }];

  // Body check and two test days (weeks 1 and 5), so the Profile cards and the Progress card have something to show.
  const weekDay = (week: number, weekday = 0) => { const d = new Date(start); d.setDate(d.getDate() + (week - 1) * 7 + weekday); return isoDate(d); };
  profile.body = {
    heightCm: 178,
    sex: "male",
    entries: [
      { id: "demo_body1", date: weekDay(1), weightKg: 83.4, waistCm: 88, neckCm: 38 },
      { id: "demo_body4", date: weekDay(4), weightKg: 82.6, waistCm: 86.5, neckCm: 38 },
    ],
    build: { thighs: "long", arms: "average", torso: "average" },
    appetite: { gain: "easily", hunger: "average" },
  };
  // Movement checks are done on the Profile; test days hold strength, fitness and the weigh-in.
  // The movement check from the Profile in week 1; the week 5 test day rechecks ankles and hips.
  const movement = { ankle: { left: 10, right: 6 }, overhead: { pass: false }, backscratch: { passLeft: true, passRight: true }, turn: { passLeft: true, passRight: false },
    thomas: { passLeft: false, passRight: false }, slr: { passLeft: true, passRight: true }, hips9090: { passLeft: true, passRight: false }, toetouch: { pass: true }, deepsquat: { pass: false } };
  profile.movement = { date: weekDay(1), results: movement };
  // Test days 1 and 4 have different focuses; push-ups, plank and the weigh-in come back, so Progress can compare them.
  profile.testDays = [
    { id: "demo_test1", date: weekDay(1, 1), week: 1, results: {
      squat5: { weight: 80, reps: 5 }, press5: { weight: 60, reps: 5 }, hinge5: { weight: 90, reps: 6 },
      pushups: { value: 24 }, plank: { value: 75 }, weighin: { weight: 83.4, value: 88 },
    } },
    { id: "demo_test5", date: weekDay(5, 1), week: 5, results: {
      ankle: { left: 11, right: 8 }, thomas: { passLeft: false, passRight: true }, hips9090: { passLeft: true, passRight: true },
      pushups: { value: 27 }, plank: { value: 90 }, weighin: { weight: 82.6, value: 86.5 },
    } },
  ];

  // Six weeks of five sessions (Monday has three: Push, then cardio, then stretching), plus a test day on Tuesday of
  // weeks 1 and 5. Weights climb every other week.
  const history: LoggedWorkout[] = [];
  for (let week = 1; week <= WEEKS_DONE; week++) {
    DAYS.forEach((d, di) => {
      // A shared Monday runs back to back: lifting at 18:00, cardio after it, stretching last.
      const date = at(week, d.weekday, 18 + DAYS.filter((x) => x.weekday === d.weekday).indexOf(d));
      const exercises: SessionExercise[] = d.lifts.map((l, li) => {
        const weight = l.secs ? 0 : round(l.start + l.step * Math.floor((week - 1) / 2) * (week === 4 ? 0.5 : 1), l.step < 1 ? 0.5 : l.step);
        return {
          uid: `sx_${week}_${di}_${li}`,
          exerciseId: l.id,
          exerciseName: l.name,
          block: l.block,
          primaryMuscles: l.muscles,
          equipment: l.equipment,
          restSeconds: l.rest,
          transitionRestSeconds: l.rest,
          ...(l.secs ? { timed: true } : {}),
          ...(l.addon ? { section: l.addon.section, track: l.addon.track } : {}),
          sets: Array.from({ length: l.sets }, (_, si) => ({
            id: `set_${week}_${di}_${li}_${si}`,
            weight,
            reps: l.secs ? 0 : Math.max(1, l.repsDone - (si >= l.sets - 1 ? 1 : 0) - (wobble(week * 31 + li * 7 + si) > 0.8 ? 1 : 0)),
            ...(l.secs ? { seconds: l.secs } : {}),
            rpe: l.secs ? 5 + Math.round(wobble(week + si) * 2) : 7 + Math.round(wobble(week + si) * 2),
            completed: true,
          })),
        };
      });
      history.push({
        id: `demo_wk_${week}_${di}`,
        date: date.toISOString(),
        dayName: d.name,
        weekNumber: week,
        jointComfort: d.id === "demo_legs" && week >= 5 ? "Mild Tightness" : "Pain-Free",
        durationMinutes: d.track === "Strength & Conditioning" ? 48 + Math.round(wobble(week * 3 + di) * 14) : 18 + Math.round(wobble(week * 3 + di) * 6),
        totalVolume: calculateVolume({ exercises }),
        exercises,
      });
    });
  }
  // The test days as logged sessions: one result per test, as the Workout page saves them.
  for (const rec of profile.testDays) {
    const plan = testRoutineDay(DEMO_TEST_DAYS[String(rec.week)], 1);
    const exercises: SessionExercise[] = plan.exercises.map((e) => ({
      uid: `sx_${rec.id}_${e.testId}`,
      exerciseId: e.exerciseId,
      exerciseName: e.exerciseName,
      block: e.block,
      primaryMuscles: [],
      equipment: null,
      restSeconds: e.restSeconds,
      transitionRestSeconds: e.transitionRestSeconds,
      testId: e.testId,
      test: rec.results[e.testId!],
      sets: [{ id: `set_${rec.id}_${e.testId}`, weight: rec.results[e.testId!]?.weight ?? 0, reps: rec.results[e.testId!]?.reps ?? 0, completed: e.block === "Compound" && !!rec.results[e.testId!] }],
    }));
    history.push({ id: `demo_${rec.id}`, date: at(rec.week, 1, 18).toISOString(), dayName: plan.dayName, weekNumber: rec.week, jointComfort: "Pain-Free", durationMinutes: 32, totalVolume: calculateVolume({ exercises }), exercises });
  }
  profile.workoutHistory = history.sort((a, b) => b.date.localeCompare(a.date));

  // Apple Watch: matching strength workouts, plus sleep, resting heart rate and HRV every day.
  const days: HealthData["days"] = {};
  const today = new Date();
  const first = new Date(start);
  for (let d = new Date(first), i = 0; d <= today; d.setDate(d.getDate() + 1), i++) {
    days[isoDate(d)] = {
      sleepMin: 380 + Math.round(wobble(i * 5) * 90),
      restingHr: 54 + Math.round(wobble(i * 11) * 6),
      hrv: 44 + Math.round(wobble(i * 17) * 16),
    };
  }
  profile.health = {
    importedAt: new Date().toISOString(),
    fileName: "Sample export",
    from: isoDate(first),
    to: isoDate(today),
    days,
    workouts: history.map((w, i) => {
      const s = new Date(w.date);
      const e = new Date(s.getTime() + w.durationMinutes * 60000);
      return { id: `demo_hk_${i}`, type: "Strength training", start: s.toISOString(), end: e.toISOString(), minutes: w.durationMinutes, kcal: 280 + Math.round(wobble(i) * 120), avgHr: 118 + Math.round(wobble(i * 3) * 14), maxHr: 158 + Math.round(wobble(i * 5) * 16), source: "Apple Watch" };
    }),
  };

  const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
  const chat: ChatMessage[] = [
    { id: "demo_c1", role: "user", text: DEMO_CHAT[0], timestamp: ago(26) },
    { id: "demo_c2", role: "model", text: DEMO_CHAT[1], timestamp: ago(26) },
  ];
  profile.chatHistory = chat;

  return { version: 2, profiles: [profile], activeProfileId: profile.id };
}
