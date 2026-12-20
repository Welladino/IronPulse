/* IronPulse-authored entries. Stable IDs are part of user workout history: never rename or recycle them.
 * The catalogue's broad muscle fields support existing UI filters; training contains the more precise planner tags.
 * These are general exercise demonstrations, not injury treatment prescriptions. */
import type { ExerciseDBItem } from "../types";

type Training = NonNullable<ExerciseDBItem["training"]>;
function movement(id: string, name: string, level: string, equipment: string, primary: string, direct: Training["direct"], joints: Training["joints"], instructions: string[], options: Partial<Training> = {}): ExerciseDBItem {
  return {
    id: `ip_${id}`, name, level, equipment, category: "strength", mechanic: "isolation", force: "pull",
    primaryMuscles: [primary], secondaryMuscles: [], images: [], instructions,
    training: { direct, indirect: [], stabilisers: [], family: "isolation", measure: "reps", joints, ...options },
  };
}

export const FUNCTIONAL_EXERCISES: ExerciseDBItem[] = [
  movement("side_lying_hip_adduction", "Side-Lying Hip Adduction", "beginner", "body only", "adductors", ["adductors"], ["hip"], [
    "Lie on your side with the bottom leg straight and the top foot resting on the floor in front.",
    "Slowly lift the bottom leg a comfortable distance without rolling your pelvis; lower with control. Repeat on both sides.",
  ]),
  movement("copenhagen_short_lever", "Short-Lever Copenhagen Plank", "intermediate", "other", "adductors", ["adductors"], ["hip", "knee", "shoulder", "elbow"], [
    "Use a sturdy, non-moving padded bench. Support your upper knee and thigh on it and rest on your lower forearm.",
    "Raise your hips into a straight line, keeping the lower leg on the floor for assistance initially. Hold only while you can maintain control; lower gently. Switch sides.",
    "This is a demanding exercise. Do not use it to test a painful groin or shoulder.",
  ], { family: "core", measure: "time", stabilisers: ["obliques", "rotator-cuff"] }),
  movement("clamshell", "Clamshell", "beginner", "body only", "abductors", ["glute-med", "hip-rotators"], ["hip"], [
    "Lie on your side with hips and knees comfortably bent and feet together.",
    "Keep the pelvis stacked as you lift the upper knee without rolling backwards; lower slowly. Repeat on both sides.",
  ]),
  movement("band_clamshell", "Banded Clamshell", "intermediate", "bands", "abductors", ["glute-med", "hip-rotators"], ["hip"], [
    "Place a light loop band above the knees. Lie on your side with knees bent and feet together.",
    "Lift the top knee while keeping the pelvis still, then return slowly. Use a band that lets you move without twisting.",
  ]),
  movement("side_lying_hip_abduction", "Side-Lying Hip Abduction", "beginner", "body only", "abductors", ["glute-med"], ["hip"], [
    "Lie on your side, lower knee bent for support, upper leg straight in line with your trunk.",
    "Lift the upper leg a comfortable distance with toes facing forward, then lower slowly without tipping your pelvis. Switch sides.",
  ]),
  movement("reverse_clamshell", "Reverse Clamshell", "beginner", "body only", "hip rotators", ["hip-rotators"], ["hip"], [
    "Lie on your side with knees bent and stacked. Keep the knees together and the pelvis still.",
    "Gently lift the upper foot while keeping the knees touching; return with control. Work within a comfortable range on both sides.",
  ]),
  movement("wall_tibialis_raise", "Wall Tibialis Raise", "beginner", "body only", "tibialis anterior", ["tibialis-anterior"], ["ankle"], [
    "Lean your back against a wall with heels on the floor, feet slightly forward.",
    "Lift the fronts of both feet without lifting the heels, then lower slowly. Move your feet closer to the wall if needed.",
  ]),
  movement("band_ankle_dorsiflexion", "Band Ankle Dorsiflexion", "beginner", "bands", "tibialis anterior", ["tibialis-anterior"], ["ankle"], [
    "Sit with your heel supported, and secure a light resistance band in front of you at floor level.",
    "Pull the forefoot towards your shin against the band and return slowly. Keep the leg still and repeat on each side.",
  ]),
  movement("band_ankle_eversion", "Band Ankle Eversion", "beginner", "bands", "fibularis", ["fibularis"], ["ankle", "foot"], [
    "Sit with your leg supported and a light band pulling the forefoot inwards from the opposite side.",
    "Turn the sole slightly outwards against the band without rotating your knee; return slowly. Repeat on both sides.",
  ]),
  movement("ankle_eversion_isometric", "Ankle Eversion Isometric", "beginner", "body only", "fibularis", ["fibularis"], ["ankle", "foot"], [
    "Sit with the outside of your foot against a fixed wall or sturdy support.",
    "Press gently outwards without moving the ankle or twisting your knee. Relax between holds. Switch sides.",
  ], { measure: "time" }),
  movement("band_ankle_inversion", "Band Ankle Inversion", "beginner", "bands", "posterior tibialis", ["posterior-tibialis"], ["ankle", "foot"], [
    "Sit with the leg supported and a light band pulling the forefoot outwards.",
    "Guide the sole slightly inwards against the resistance without rolling the lower leg; return under control. Switch sides.",
  ]),
  movement("ankle_inversion_isometric", "Ankle Inversion Isometric", "beginner", "body only", "posterior tibialis", ["posterior-tibialis"], ["ankle", "foot"], [
    "Sit with the inner edge of your foot against a fixed support.",
    "Press gently inwards while keeping the ankle and lower leg still. Relax between holds. Switch sides.",
  ], { measure: "time" }),
  movement("seated_short_foot", "Seated Short Foot", "beginner", "body only", "intrinsic foot muscles", ["intrinsic-foot"], ["foot"], [
    "Sit with your whole foot on the floor and your toes relaxed.",
    "Gently draw the ball of your foot towards the heel to lift the arch without curling your toes. Relax and repeat on both feet.",
  ]),
  movement("standing_short_foot", "Standing Short Foot", "intermediate", "body only", "intrinsic foot muscles", ["intrinsic-foot"], ["foot", "ankle"], [
    "Stand next to a stable support, keeping weight evenly across the heel and the base of the big and little toes.",
    "Gently lift the arch without curling the toes or shifting your weight outwards. Relax and repeat.",
  ], { stabilisers: ["posterior-tibialis"] }),
  movement("toe_yoga", "Toe Yoga (Independent Toe Lifts)", "beginner", "body only", "intrinsic foot muscles", ["intrinsic-foot"], ["foot"], [
    "Sit with the foot flat and relaxed.",
    "Lift the big toe while the other toes stay down, then reverse the pattern. Keep the motion small and controlled.",
  ]),
  movement("serratus_wall_slide", "Serratus Wall Slide", "beginner", "body only", "serratus anterior", ["serratus-anterior"], ["shoulder"], [
    "Face a wall with your forearms resting against it and elbows comfortably bent.",
    "Slide the arms up as far as you can without pain, shrugging or arching your back. Let the shoulder blades move naturally. Lower slowly.",
  ], { indirect: ["lower-traps"] }),
  movement("wall_push_up_plus", "Wall Push-Up Plus", "beginner", "body only", "serratus anterior", ["serratus-anterior"], ["shoulder", "wrist", "elbow"], [
    "Stand facing a wall with hands at shoulder height and feet at a comfortable distance.",
    "With elbows straight, gently let the chest move towards the wall, then push the wall away so the shoulder blades glide apart. Keep the neck relaxed.",
  ], { stabilisers: ["deep-core"] }),
  movement("quadruped_push_up_plus", "Quadruped Scapular Push-Up Plus", "intermediate", "body only", "serratus anterior", ["serratus-anterior"], ["shoulder", "wrist", "knee"], [
    "Start on hands and knees with hands beneath shoulders.",
    "Keeping elbows straight, let the chest sink slightly between the shoulder blades, then push the floor away. Avoid rounding the lower back.",
  ], { stabilisers: ["deep-core"] }),
  movement("prone_y_raise", "Prone Y Raise", "beginner", "body only", "lower trapezius", ["lower-traps"], ["shoulder"], [
    "Lie face down with arms extended diagonally overhead in a Y, thumbs pointing upwards.",
    "Gently lift the arms a small distance without shrugging or arching the lower back; lower slowly.",
  ], { indirect: ["rear-delts"], stabilisers: ["rotator-cuff"] }),
  movement("wall_y_lift_off", "Wall Y Lift-Off", "intermediate", "body only", "lower trapezius", ["lower-traps"], ["shoulder"], [
    "Face a wall with arms in a comfortable Y position.",
    "Without leaning back, gently lift the hands a small distance away from the wall, then return. Keep the neck relaxed and avoid forcing the range.",
  ], { indirect: ["serratus-anterior"] }),
  movement("supine_abdominal_brace", "Supine Abdominal Brace", "beginner", "body only", "abdominals", ["deep-core"], ["back"], [
    "Lie on your back with knees bent and feet resting on the floor.",
    "Gently tighten your abdomen as if preparing for a small push, while continuing to breathe normally. Relax between holds.",
  ], { family: "core", measure: "time" }),
  movement("bird_dog", "Bird Dog", "beginner", "body only", "abdominals", ["deep-core", "lower-back"], ["back", "shoulder", "wrist", "knee"], [
    "Start on hands and knees with your spine in a comfortable neutral position.",
    "Reach one arm and the opposite leg away without letting the pelvis twist or the lower back sag. Return slowly and alternate sides.",
  ], { family: "core", stabilisers: ["glute-med", "obliques"] }),
  movement("supine_heel_slide", "Supine Heel Slide", "beginner", "body only", "abdominals", ["deep-core"], ["back", "hip", "knee"], [
    "Lie on your back with knees bent and feet resting on the floor.",
    "Gently brace your abdomen, slide one heel away along the floor while staying comfortable, then bring it back. Alternate legs and breathe normally.",
  ], { family: "core" }),
];
