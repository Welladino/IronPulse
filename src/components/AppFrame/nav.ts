/* Pages in the main menu and the Plan sections. */
import { BarChart3, BookOpen, CalendarDays, ListChecks, Route, Dumbbell, MessageSquare, UserRound } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PlanSubTab, TabId } from "../../types";

export const NAV: { id: TabId; label: string; short: string; icon: LucideIcon }[] = [
  // Plan first: it's set up before anything else works.
  { id: "plan", label: "Plan", short: "Plan", icon: CalendarDays },
  { id: "workout", label: "Workout", short: "Workout", icon: Dumbbell },
  { id: "dashboard", label: "Progress", short: "Progress", icon: BarChart3 },
  { id: "guide", label: "Guide", short: "Guide", icon: BookOpen },
  { id: "coach", label: "AI coach", short: "Coach", icon: MessageSquare },
];

export const PLAN_SUBS: { id: PlanSubTab; label: string; icon: LucideIcon; accent: string }[] = [
  { id: "you", label: "Profile", icon: UserRound, accent: "var(--volt-edge)" },
  { id: "tracks", label: "Tracks", icon: Route, accent: "var(--blue)" },
  { id: "routine", label: "Routine", icon: ListChecks, accent: "var(--ember)" },
  { id: "calendar", label: "Calendar", icon: CalendarDays, accent: "var(--violet)" },
];

/** Up to two initials for the avatar. */
export function initials(name: string) {
  return name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "IP";
}
