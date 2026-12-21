/* Which movements fit the athlete's equipment, and which can be done away from the gym. */
import { EquipmentOption, ExerciseDBItem } from "../types";

const EQUIPMENT_MAP: Record<Exclude<EquipmentOption, "Full Gym">, string[]> = {
  Barbell: ["barbell"],
  Dumbbells: ["dumbbell"],
  Cables: ["cable"],
  Machines: ["machine"],
  Bodyweight: ["body only"],
  Kettlebells: ["kettlebells"],
  Bands: ["bands"],
  "EZ Curl Bar": ["e-z curl bar"],
};

/** Cardio that needs no gym and no bike (the library files these under "other"). */
const OUTDOOR_CARDIO = new Set(["Rope_Jumping", "Trail_Running_Walking"]);

/** True for movements done away from the gym: bodyweight, resistance bands, running or skipping. No cycling. */
export function fitsAwayFromGym(ex: ExerciseDBItem): boolean {
  const eq = (ex.equipment ?? "body only").toLowerCase();
  return eq === "body only" || eq === "bands" || OUTDOOR_CARDIO.has(ex.id);
}

export function filterExercisesByUserEquipment(
  exercises: ExerciseDBItem[],
  selectedEquipment: EquipmentOption[],
  excludedNamesOrEquipment: string[] = []
): ExerciseDBItem[] {
  let pool = exercises;

  if (selectedEquipment.length > 0 && !selectedEquipment.includes("Full Gym")) {
    const allowedSet = new Set<string>();
    for (const eq of selectedEquipment) {
      if (eq === "Full Gym") continue;
      const mapped = EQUIPMENT_MAP[eq];
      if (mapped) {
        mapped.forEach((item) => allowedSet.add(item));
      }
    }

    pool = pool.filter((ex) => {
      const normalized = (ex.equipment ?? "body only").toLowerCase();
      if (selectedEquipment.includes("Bodyweight") && (!ex.equipment || normalized === "body only")) {
        return true;
      }
      return allowedSet.has(normalized);
    });
  }

  if (excludedNamesOrEquipment.length > 0) {
    const excludedLower = excludedNamesOrEquipment.map((s) => s.toLowerCase());
    pool = pool.filter((ex) => {
      const eq = (ex.equipment ?? "body only").toLowerCase();
      const name = ex.name.toLowerCase();
      return !excludedLower.some((token) => {
        if (token === "bench") return name.includes("bench");
        if (token === "rack") return name.includes("barbell") && name.includes("squat");
        return eq.includes(token) || name.includes(token);
      });
    });
  }

  return pool;
}
