/* The real muscles inside each muscle group (catalogue/muscles.ts), and what each group does, in plain words. Used by
 * the "Why this exercise" reasons (planning/rationale.ts) so they can say "infraspinatus and teres minor" rather than
 * only "rotator cuff". `forMovement` narrows a group to the muscles a movement mainly works, from its name. */
import type { ExerciseDBItem } from "../types";
import type { Muscle } from "./muscles";

export interface GroupAnatomy {
  /** The anatomical muscles in the group. */
  muscles: string[];
  /** What the group does, as the end of "…, which …". */
  does: string;
}

export const ANATOMY: Record<Muscle, GroupAnatomy> = {
  chest: { muscles: ["pectoralis major"], does: "bring your arms forward and across your body, as in a press or a hug" },
  "front-delts": { muscles: ["anterior deltoid"], does: "lift your arm forward and help every press" },
  "side-delts": { muscles: ["lateral deltoid"], does: "lift your arm out to the side and give the shoulders their width" },
  "rear-delts": { muscles: ["posterior deltoid"], does: "pull your arm back and turn it outward" },
  "rotator-cuff": {
    muscles: ["supraspinatus", "infraspinatus", "teres minor", "subscapularis"],
    does: "keep the ball of your upper arm centred in the shoulder socket while the bigger muscles move it",
  },
  "upper-back": { muscles: ["rhomboids", "middle trapezius"], does: "squeeze your shoulder blades together and keep your upper back upright" },
  lats: { muscles: ["latissimus dorsi", "teres major"], does: "pull your arms down and back, as in a pull-up or a row" },
  "serratus-anterior": { muscles: ["serratus anterior"], does: "hold your shoulder blades flat against your ribs and turn them upward when you reach overhead" },
  "lower-traps": { muscles: ["lower trapezius"], does: "pull your shoulder blades down and help turn them upward when you reach overhead" },
  traps: { muscles: ["upper trapezius"], does: "lift and support your shoulder blades, as in a shrug or a heavy carry" },
  biceps: { muscles: ["biceps brachii", "brachialis"], does: "bend your elbow and turn your palm up" },
  triceps: { muscles: ["triceps brachii"], does: "straighten your elbow" },
  forearms: { muscles: ["wrist and finger flexors", "wrist extensors", "brachioradialis"], does: "grip, and hold your wrist steady" },
  neck: { muscles: ["sternocleidomastoid", "splenius capitis", "upper trapezius"], does: "move and hold your head" },
  abs: { muscles: ["rectus abdominis"], does: "curl your trunk forward and stop your lower back from arching" },
  obliques: { muscles: ["external obliques", "internal obliques"], does: "twist and bend your trunk, and stop it twisting or tipping when a load pulls it" },
  "deep-core": {
    muscles: ["transversus abdominis", "pelvic floor", "diaphragm", "multifidus"],
    does: "wrap your trunk like a corset under the six-pack muscles and brace it, so your spine stays steady when you lift, carry or breathe hard",
  },
  "lower-back": { muscles: ["erector spinae", "multifidus"], does: "keep your back straight and stand you up from a bend" },
  glutes: { muscles: ["gluteus maximus"], does: "drive your hips forward and stand you up from a squat or a hinge" },
  "glute-med": { muscles: ["gluteus medius", "gluteus minimus"], does: "lift your leg out to the side and keep your hips and knees level when you stand on one leg" },
  adductors: { muscles: ["adductor magnus", "adductor longus", "adductor brevis", "gracilis", "pectineus"], does: "pull your legs together and steady your hips and knees in squats, lunges and changes of direction" },
  "hip-rotators": {
    muscles: ["piriformis", "obturator internus and externus", "gemelli", "quadratus femoris"],
    does: "turn your thigh outward and keep the ball of the hip centred in its socket",
  },
  "hip-flexors": { muscles: ["iliopsoas", "rectus femoris"], does: "lift your knee towards your chest" },
  quads: { muscles: ["rectus femoris", "vastus lateralis", "vastus medialis", "vastus intermedius"], does: "straighten your knee" },
  hamstrings: { muscles: ["biceps femoris", "semitendinosus", "semimembranosus"], does: "bend your knee and help your glutes drive your hips forward" },
  calves: { muscles: ["gastrocnemius", "soleus"], does: "point your foot and push you off the ground" },
  "tibialis-anterior": { muscles: ["tibialis anterior"], does: "lift the front of your foot and control it as it lands" },
  fibularis: { muscles: ["fibularis longus", "fibularis brevis"], does: "turn the sole of your foot outward and stop the ankle rolling" },
  "posterior-tibialis": { muscles: ["tibialis posterior"], does: "hold up the arch of your foot and turn the sole inward" },
  "intrinsic-foot": { muscles: ["abductor hallucis", "flexor digitorum brevis", "quadratus plantae"], does: "shape and hold up the arch from inside the foot" },
};

/** Narrower muscles for a group in a given movement, by its name: the group, a pattern, the muscles and what they do. */
const NARROW: { group: Muscle; name: RegExp; muscles: string[]; does?: string }[] = [
  { group: "rotator-cuff", name: /external rotation|face pull|y-t-w|w raise|no.?money/i, muscles: ["infraspinatus", "teres minor"], does: "turn your upper arm outward and keep the ball of the shoulder centred" },
  { group: "rotator-cuff", name: /internal rotation/i, muscles: ["subscapularis"], does: "turn your upper arm inward and keep the ball of the shoulder centred" },
  { group: "rotator-cuff", name: /scaption|full can|empty can/i, muscles: ["supraspinatus"], does: "start lifting your arm and keep the ball of the shoulder centred" },
  { group: "chest", name: /incline/i, muscles: ["pectoralis major, upper (clavicular) head"] },
  { group: "chest", name: /decline|\bdips?\b/i, muscles: ["pectoralis major, lower (sternal) head"] },
  { group: "biceps", name: /hammer|reverse.*curl|zottman|cross.?body/i, muscles: ["brachialis", "brachioradialis", "biceps brachii"] },
  { group: "biceps", name: /preacher|spider|concentration/i, muscles: ["short head of the biceps brachii", "brachialis"] },
  { group: "biceps", name: /incline.*curl|drag curl/i, muscles: ["long head of the biceps brachii"] },
  { group: "triceps", name: /overhead|french|skull|lying.*extension|ez.?bar.*extension/i, muscles: ["triceps brachii, mostly the long head"] },
  { group: "triceps", name: /pushdown|push.?down|kickback/i, muscles: ["triceps brachii, mostly the lateral and medial heads"] },
  { group: "calves", name: /seated calf/i, muscles: ["soleus"], does: "point your foot with the knee bent, and carry you through long walks and runs" },
  { group: "calves", name: /standing calf|donkey|calf raise.*(straight|standing)/i, muscles: ["gastrocnemius", "soleus"] },
  { group: "quads", name: /leg extension|sissy/i, muscles: ["rectus femoris", "vastus lateralis", "vastus medialis", "vastus intermedius"] },
  { group: "hamstrings", name: /leg curl|nordic|glute.?ham/i, muscles: ["biceps femoris", "semitendinosus", "semimembranosus"], does: "bend your knee" },
  { group: "lats", name: /straight.?arm|pullover/i, muscles: ["latissimus dorsi"] },
];

/** The muscles a movement works in a group, and what they do there. */
export function forMovement(group: Muscle, ex?: ExerciseDBItem): GroupAnatomy {
  const base = ANATOMY[group];
  const hit = ex ? NARROW.find((n) => n.group === group && n.name.test(ex.name)) : undefined;
  return hit ? { muscles: hit.muscles, does: hit.does ?? base.does } : base;
}

/** "infraspinatus and teres minor". */
export function anatomyList(group: Muscle, ex?: ExerciseDBItem): string {
  const ms = forMovement(group, ex).muscles;
  return ms.length <= 1 ? ms.join("") : `${ms.slice(0, -1).join(", ")} and ${ms[ms.length - 1]}`;
}
