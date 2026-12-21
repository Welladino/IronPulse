/* Rehab moves for a hurt or stiff joint. An active injury, or a limited movement check, names joints; each joint has
 * moves in three stages: range (get the movement back), strength (load it), control (balance, then landing). They are
 * added to the list the AI builds from, so the Rehab track and the prehab warm-up have the right work to choose from.
 * IronPulse suggests exercises; it doesn't diagnose or treat, and a physio's own list comes first. */
import type { InjurySeverity, UserProfile } from "../types";
import type { Joint } from "../catalogue/tags";
import { injuredJoints } from "./pick";
import { MOVEMENT_TESTS, isLimited, latestMovement } from "./testDays";

export type RehabStage = "range" | "strength" | "control";

/** Catalogue ids per joint and stage, easiest first. Hops come last in control and only for mild injuries. */
export const REHAB_MOVES: Record<Joint, Record<RehabStage, string[]>> = {
  ankle: {
    range: ["ip_band_ankle_mobilisation", "Ankle_Circles", "Standing_Gastrocnemius_Calf_Stretch", "Seated_Calf_Stretch", "Peroneals_Stretch"],
    strength: ["ip_ankle_eversion_isometric", "ip_ankle_inversion_isometric", "ip_band_ankle_eversion", "ip_band_ankle_inversion", "ip_band_ankle_dorsiflexion", "ip_wall_tibialis_raise", "Standing_Calf_Raises", "Dumbbell_Seated_One-Leg_Calf_Raise"],
    control: ["ip_seated_short_foot", "ip_standing_short_foot", "Balance_Board", "Single-Leg_Hop_Progression", "Single-Leg_Lateral_Hop"],
  },
  foot: {
    range: ["Foot-SMR", "ip_toe_yoga", "Calf_Stretch_Hands_Against_Wall"],
    strength: ["ip_seated_short_foot", "ip_standing_short_foot", "Standing_Calf_Raises"],
    control: ["Balance_Board"],
  },
  knee: {
    range: ["ip_supine_heel_slide", "Knee_Circles", "Quad_Stretch"],
    strength: ["Single_Leg_Glute_Bridge", "Single-Leg_Leg_Extension", "Bodyweight_Squat", "Dumbbell_Step_Ups", "Seated_Band_Hamstring_Curl"],
    control: ["Step-up_with_Knee_Raise", "Balance_Board", "Single-Leg_Hop_Progression"],
  },
  hip: {
    range: ["Standing_Hip_Circles", "Kneeling_Hip_Flexor", "90_90_Hamstring", "ip_band_hip_rock_back"],
    strength: ["ip_clamshell", "ip_side_lying_hip_abduction", "ip_side_lying_hip_adduction", "Single_Leg_Glute_Bridge", "Monster_Walk"],
    control: ["ip_copenhagen_short_lever", "Step-up_with_Knee_Raise"],
  },
  back: {
    range: ["Cat_Stretch", "Childs_Pose", "Standing_Pelvic_Tilt"],
    strength: ["ip_supine_abdominal_brace", "Dead_Bug", "ip_bird_dog", "Pelvic_Tilt_Into_Bridge", "Side_Bridge"],
    control: ["Plank", "Hyperextensions_Back_Extensions"],
  },
  shoulder: {
    range: ["Shoulder_Circles", "ip_band_shoulder_pass_through", "Round_The_World_Shoulder_Stretch"],
    strength: ["External_Rotation_with_Band", "Internal_Rotation_with_Band", "Band_Pull_Apart", "ip_band_face_pull", "ip_serratus_wall_slide", "ip_prone_y_raise"],
    control: ["ip_wall_push_up_plus", "ip_band_ytw_raise", "Scapular_Pull-Up"],
  },
  elbow: {
    range: ["Elbow_Circles", "Kneeling_Forearm_Stretch"],
    strength: ["Dumbbell_Lying_Supination", "Dumbbell_Lying_Pronation", "Hammer_Curls"],
    control: ["Wrist_Roller"],
  },
  wrist: {
    range: ["Wrist_Circles", "Kneeling_Forearm_Stretch"],
    strength: ["Seated_Dumbbell_Palms-Up_Wrist_Curl", "Seated_Dumbbell_Palms-Down_Wrist_Curl", "Dumbbell_Lying_Supination"],
    control: ["Wrist_Roller"],
  },
};

/** Hops and other landing work: only once an injury is mild. */
const LANDING = new Set(["Single-Leg_Hop_Progression", "Single-Leg_Lateral_Hop"]);

/** Which joint a limited movement check points to. The deep squat is left out: it mixes ankles, hips and upper back. */
const TEST_JOINT: Record<string, Joint> = { ankle: "ankle", overhead: "shoulder", thomas: "hip", hips9090: "hip" };

export interface RehabNeed {
  joint: Joint;
  /** From an active injury, or "limited" from a movement check (range work only). */
  why: InjurySeverity | "limited";
  /** What to tell the AI: the injury's area, or the check's name. */
  source: string;
}

/** The joints that need rehab work: each active injury's joints, then joints a movement check found limited. */
export function rehabNeeds(p: Pick<UserProfile, "injuries" | "movement" | "testDays">): RehabNeed[] {
  const out: RehabNeed[] = [];
  for (const inj of p.injuries.filter((i) => i.active)) {
    for (const joint of injuredJoints(inj)) out.push({ joint, why: inj.severity, source: inj.area });
  }
  const latest = latestMovement(p as UserProfile);
  for (const t of MOVEMENT_TESTS) {
    const joint = TEST_JOINT[t.id];
    if (joint && latest && isLimited(t, latest.results[t.id])) out.push({ joint, why: "limited", source: t.name });
  }
  return out;
}

/** The stages a need allows: severe is range only; moderate adds strength and control without landing; mild has all. */
function stagesFor(why: RehabNeed["why"]): RehabStage[] {
  return why === "Severe" || why === "limited" ? ["range"] : ["range", "strength", "control"];
}

/** Catalogue ids for the needs, each once, in stage order (range, strength, control). */
export function rehabMoveIds(needs: RehabNeed[]): string[] {
  const ids: string[] = [];
  for (const stage of ["range", "strength", "control"] as RehabStage[]) {
    for (const n of needs) {
      if (!stagesFor(n.why).includes(stage)) continue;
      for (const id of REHAB_MOVES[n.joint][stage]) {
        if (LANDING.has(id) && n.why !== "Mild") continue;
        if (!ids.includes(id)) ids.push(id);
      }
    }
  }
  return ids;
}

/** One line per joint for the routine prompt: what to give it and how to progress it. */
export function rehabBrief(needs: RehabNeed[]): string[] {
  const byJoint = new Map<Joint, RehabNeed[]>();
  for (const n of needs) byJoint.set(n.joint, [...(byJoint.get(n.joint) ?? []), n]);
  return [...byJoint].map(([joint, ns]) => {
    const why = ns.map((n) => (n.why === "limited" ? `${n.source} check limited` : `${n.source}, ${n.why.toLowerCase()}`)).join("; ");
    const stages = [...new Set(ns.flatMap((n) => stagesFor(n.why)))];
    return `${joint} (${why}): ${stages.join(", then ")}`;
  });
}
