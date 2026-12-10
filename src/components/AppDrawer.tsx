import React, { useEffect, useState } from "react";
import {
  X,
  Dumbbell,
  CalendarDays,
  BarChart3,
  MessageSquare,
  ShieldAlert,
  FileSpreadsheet,
  Settings,
  Check,
  ChevronRight,
  ChevronDown,
  Layers,
  CalendarRange,
  BookOpen,
  Utensils,
  Compass,
} from "lucide-react";
import { PlanSubTab, TabId, UserProfile } from "../types";

export interface NavItem {
  id: TabId;
  label: string;
  subtitle: string;
  icon: typeof Dumbbell;
}

export const PLAN_SUB_ITEMS: {
  id: PlanSubTab;
  label: string;
  icon: typeof Layers;
}[] = [
  { id: "tracks", label: "Tracks", icon: Layers },
  { id: "calendar", label: "Calendar", icon: CalendarRange },
  { id: "routine", label: "Routine", icon: Dumbbell },
  { id: "library", label: "Library", icon: BookOpen },
];

export const APP_NAV_ITEMS: NavItem[] = [
  {
    id: "workout",
    label: "Active Workout",
    subtitle: "Log sets, rest & swap gear",
    icon: Dumbbell,
  },
  {
    id: "plan",
    label: "Training Plan",
    subtitle: "Tracks, calendar, routine & library",
    icon: CalendarDays,
  },
  {
    id: "diet",
    label: "Diet & Fuel",
    subtitle: "Session-based nutrition & food log",
    icon: Utensils,
  },
  {
    id: "guide",
    label: "Training Guide",
    subtitle: "PNF, Arnold split, cardio & tips",
    icon: Compass,
  },
  {
    id: "dashboard",
    label: "Progress Dashboard",
    subtitle: "Volume, 1RM & joint recovery",
    icon: BarChart3,
  },
  {
    id: "coach",
    label: "AI Coach",
    subtitle: "Form, rehab & load guidance",
    icon: MessageSquare,
  },
  {
    id: "gear",
    label: "Profile, Injuries & Gear",
    subtitle: "Age, body stats, limits & gear",
    icon: ShieldAlert,
  },
];

interface AppDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: TabId;
  planSubTab: PlanSubTab;
  onSelectTab: (tab: TabId) => void;
  onSelectPlanSubTab: (sub: PlanSubTab) => void;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  onSelectProfile: (id: string) => void;
  onOpenBackup: () => void;
  sheetConnected: boolean;
}

export const AppDrawer: React.FC<AppDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  planSubTab,
  onSelectTab,
  onSelectPlanSubTab,
  profiles,
  activeProfile,
  onSelectProfile,
  onOpenBackup,
  sheetConnected,
}) => {
  const [planSubMenuOpen, setPlanSubMenuOpen] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="App navigation drawer"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 w-[300px] sm:w-[320px] max-w-[86vw] h-full bg-zinc-950 border-r border-zinc-800/80 flex flex-col justify-between overflow-y-auto">
        <div className="p-5 space-y-6">
          {/* Drawer Header */}
          <div className="flex items-center justify-between">
            <span className="font-display text-2xl font-bold tracking-tight text-white">
              IronPulse
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Navigation with Training Plan Sub-Menu */}
          <nav aria-label="Main navigation" className="space-y-1.5">
            {APP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const hasActiveSession =
                item.id === "workout" && Boolean(activeProfile.activeSession);
              const isPlanItem = item.id === "plan";

              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (isPlanItem) {
                          setPlanSubMenuOpen((prev) => !prev);
                          if (!active) {
                            onSelectTab("plan");
                          }
                        } else {
                          onSelectTab(item.id);
                          onClose();
                        }
                      }}
                      className={`flex-1 min-h-[52px] px-3.5 py-2.5 rounded-2xl text-left flex items-center gap-3.5 transition-colors ${
                        active
                          ? "bg-lime-400/12 text-white"
                          : "text-zinc-300 hover:bg-zinc-900/80 hover:text-white"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? "bg-lime-400 text-zinc-950"
                            : "bg-zinc-900 text-zinc-400"
                        }`}
                      >
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold flex items-center justify-between gap-2">
                          <span className="truncate">{item.label}</span>
                          {hasActiveSession && (
                            <span className="text-[11px] font-medium text-lime-400 shrink-0">
                              Live
                            </span>
                          )}
                          {isPlanItem && (
                            <ChevronDown
                              className={`w-4 h-4 text-zinc-500 transition-transform shrink-0 ${
                                planSubMenuOpen ? "rotate-180" : ""
                              }`}
                            />
                          )}
                        </div>
                        <div className="text-xs text-zinc-500 truncate mt-0.5">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Training Plan Sub-Menu Options */}
                  {isPlanItem && planSubMenuOpen && (
                    <div className="ml-6 pl-4 border-l border-zinc-800/80 space-y-1 py-1">
                      {PLAN_SUB_ITEMS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = active && planSubTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              onSelectPlanSubTab(sub.id);
                              onClose();
                            }}
                            className={`w-full min-h-[42px] px-3 rounded-xl text-left text-sm flex items-center gap-2.5 transition-colors ${
                              subActive
                                ? "bg-zinc-900 text-lime-400 font-semibold"
                                : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/60"
                            }`}
                          >
                            <SubIcon className="w-4 h-4 shrink-0" />
                            <span>{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Hairline Divider + Profile Switcher */}
          <div className="pt-5 border-t border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium text-zinc-400">
                Training Profiles
              </span>
              <span className="text-xs font-mono-num text-zinc-500">
                W{activeProfile.quarterPlan.currentWeek}/12
              </span>
            </div>

            <div className="space-y-1">
              {profiles.map((p) => {
                const selected = p.id === activeProfile.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectProfile(p.id);
                      onClose();
                    }}
                    className={`w-full min-h-[44px] px-3 rounded-xl text-left flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? "bg-zinc-900 text-white"
                        : "text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{p.name}</div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        Age {p.age} · {p.goals[0] ?? "Training"}
                      </div>
                    </div>
                    {selected && (
                      <Check className="w-4 h-4 text-lime-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Drawer Footer: Profiles & Google Sheets */}
        <div className="p-5 border-t border-zinc-800/80">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBackup();
            }}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-zinc-900 hover:bg-zinc-800/90 text-zinc-200 flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {sheetConnected ? (
                <FileSpreadsheet className="w-4 h-4 text-lime-400 shrink-0" />
              ) : (
                <Settings className="w-4 h-4 text-zinc-400 shrink-0" />
              )}
              <div className="text-left min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  Profiles & Google Sheets
                </div>
                <div className="text-[11px] text-zinc-500 truncate">
                  {sheetConnected ? "Google Sheet linked" : "Add profiles, JSON/CSV or Sheet"}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
          </button>
        </div>
      </aside>
    </div>
  );
};
