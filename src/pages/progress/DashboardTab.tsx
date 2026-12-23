/* The Progress page: overview tiles, then Trends, History, Test days or Apple Watch. Sections live in ./Progress/. */
import "./Progress.css";
import { PlanHero, PlanTile } from "../plan/PlanHome";
import { InfoFacts, InfoSection, PageInfo, StatTile, Tiles } from "../../components/ui";
import { TestDaysCard } from "./TestDaysCard";
import React, { useMemo, useState } from "react";
import { HealthCard } from "./HealthCard";
import { TrendsSection } from "./TrendsSection";
import { HistorySection } from "./HistorySection";
import { ActivityGraph } from "./ActivityGraph";
import { UserProfile } from "../../types";
import { getPhaseForWeek } from "../../data/storage";

interface DashboardTabProps {
  profile: UserProfile;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  /** Open on this section instead of the overview (History, straight after a saved session). */
  initialView?: "history" | null;
}


export const DashboardTab: React.FC<DashboardTabProps> = ({
  profile,
  onUpdateProfile,
  initialView = null,
}) => {
  const sections = [
    { id: "trends", title: "Trends", summary: "Volume and strength" },
    { id: "history", title: "History", summary: `${profile.workoutHistory.length} workouts logged` },
    { id: "tests", title: "Test days", summary: profile.testDays?.length ? `${profile.testDays.length} test days logged` : "Compare test results" },
    { id: "watch", title: "Apple Watch", summary: profile.health ? "Sleep and recovery" : "Import health data" },
  ] as const;
  const [view, setView] = useState<typeof sections[number]["id"] | null>(initialView);
  const activeSection = sections.find((section) => section.id === view);
  const navigate = (id: typeof view) => {
    setView(id);
    window.scrollTo({ top: 0 });
  };
  const history = profile.workoutHistory;
  const activePhase = getPhaseForWeek(profile.quarterPlan, profile.quarterPlan.currentWeek);

  // KPIs. The week is counted in sets done, the way the plan counts it (weekly sets). Volume (weight × reps over every
  // set) runs into the thousands, so it's only a note, in tonnes (or thousands of lb).
  const stats = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 86400000;
    const workoutsThisWeek = history.filter(
      (w) => now - new Date(w.date).getTime() <= sevenDaysMs
    ).length;

    const thisWeek = history.filter((w) => now - new Date(w.date).getTime() <= sevenDaysMs);
    const weekSets = thisWeek.reduce((acc, w) => acc + w.exercises.reduce((n, e) => n + e.sets.filter((x) => x.completed).length, 0), 0);
    const weekVolume = thisWeek.reduce((acc, w) => acc + (w.totalVolume || 0), 0);

    // Compute streak (consecutive days/sessions with <= 4 days gap from most recent)
    let streak = 0;
    if (history.length > 0) {
      const sortedDates = [...history]
        .map((w) => new Date(w.date).getTime())
        .sort((a, b) => b - a);
      const daysSinceLast = (now - sortedDates[0]) / 86400000;
      if (daysSinceLast <= 4) {
        streak = 1;
        for (let i = 1; i < sortedDates.length; i++) {
          const gap = (sortedDates[i - 1] - sortedDates[i]) / 86400000;
          if (gap <= 4) {
            streak++;
          } else {
            break;
          }
        }
      }
    }

    const comfortCounts = {
      painFree: history.filter((w) => !w.jointComfort || w.jointComfort === "Pain-Free").length,
      tight: history.filter((w) => w.jointComfort === "Mild Tightness").length,
      flared: history.filter((w) => w.jointComfort === "Flared Up").length,
    };

    return { workoutsThisWeek, weekSets, weekVolume, streak, comfortCounts };
  }, [history]);


  return (
    <div className="ip-progress">
      <PageInfo eyebrow={`Week ${profile.quarterPlan.currentWeek} of 12 · ${activePhase.name}`} title="Progress">
        <InfoSection label="Athlete">
          <InfoFacts
            items={[
              { label: "Name", value: profile.name },
              { label: "Age", value: profile.age },
              { label: "Week", value: `${profile.quarterPlan.currentWeek} of 12` },
              { label: "Sessions logged", value: history.length },
            ]}
          />
        </InfoSection>
        <InfoSection label="What this page is for">
          <p>How your training is going: sessions and sets done in the last 7 days (the note under it is volume, weight times reps over every set, in tonnes), your streak, how many sessions were pain-free, and a year of training days. Darker days had more sets.</p>
          <p>Trends shows volume and strength. Open History to review or edit workouts, Test days to compare results, or Watch to manage Apple Watch data.</p>
        </InfoSection>
        {history.length === 0 && (
          <InfoSection label="No history yet">
            <p>Log a workout to start tracking. Your sessions, charts and streak will show up here.</p>
          </InfoSection>
        )}
      </PageInfo>

      <PlanHero title={activeSection?.title ?? "Progress"} backLabel="Progress"
        onBack={view ? () => navigate(null) : undefined} context={profile.quarterPlan.title || "Training overview"}
        week={profile.quarterPlan.currentWeek} phase={activePhase.name} />

      {!view && <>
        <Tiles>
          <StatTile label="Sessions · 7 days" value={stats.workoutsThisWeek} note={`${history.length} logged in total`} />
          <StatTile label="Sets · 7 days" value={stats.weekSets} unit={stats.weekSets === 1 ? "set" : "sets"} note={stats.weekVolume > 0 ? `Volume ${bigWeight(stats.weekVolume, profile.unit).text}` : "Sets you ticked as done"} />
          <StatTile label="Active streak" value={stats.streak} unit={stats.streak === 1 ? "session" : "sessions"} note="Up to 4 days apart" />
          <StatTile
            label="Pain-free sessions"
            value={history.length > 0 ? `${Math.round((stats.comfortCounts.painFree / history.length) * 100)}%` : "—"}
            note={history.length ? `${stats.comfortCounts.painFree} of ${history.length} sessions` : undefined}
            delta={stats.comfortCounts.flared > 0 ? `${stats.comfortCounts.flared} flared` : undefined}
            trend="down"
          />
        </Tiles>

        <ActivityGraph history={history} />

        <nav className="ip-plan-grid" aria-label="Progress sections">
          {sections.map(({ id, title, summary }) => (
            <PlanTile key={id} id={id} title={title} summary={[summary]} state="done" onOpen={() => navigate(id)} />
          ))}
        </nav>
      </>}

      <div hidden={view !== "tests"}><TestDaysCard profile={profile} /></div>
      <div hidden={view !== "watch"}><HealthCard profile={profile} onUpdateProfile={onUpdateProfile} /></div>

      {view === "trends" && <TrendsSection profile={profile} recent={stats.workoutsThisWeek > 0} />}

      <HistorySection profile={profile} onUpdateProfile={onUpdateProfile} hidden={view !== "history"} />
    </div>
  );
};

/** A large weight, readably: 15,171 kg → 15.2 t; 33,450 lb → 33.5k lb; under 1,000 as it is. */
function bigWeight(n: number, unit: string): { value: string; unit: string; text: string } {
  if (n < 1000) return { value: Math.round(n).toLocaleString(), unit, text: `${Math.round(n).toLocaleString()} ${unit}` };
  const k = (n / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 });
  return unit === "kg" ? { value: k, unit: "t", text: `${k} t` } : { value: `${k}k`, unit, text: `${k}k ${unit}` };
}
