/* Skill: turn workout records from anywhere (notes, a logbook photo, another app's export) into a CSV that
 * IronPulse imports (Settings → Import). The columns and values match exportProfileToCSV / parseCSVToWorkouts
 * in src/lib/storage.ts; change them together. tests/integration/skills.ts checks the example parses. */
import type { AiSkill } from "./types";

export const EXAMPLE_CSV = `Date,Week,Workout,JointComfort,Exercise,Block,PrimaryMuscles,SetNumber,Weight,Unit,Reps,RPE,Completed,Seconds
2026-03-02,1,"Upper A","Pain-Free","Barbell Bench Press - Medium Grip","Compound","chest",1,60,kg,8,7,TRUE,
2026-03-02,1,"Upper A","Pain-Free","Barbell Bench Press - Medium Grip","Compound","chest",2,60,kg,8,8,TRUE,
2026-03-02,1,"Upper A","Pain-Free","Pullups","Compound","lats",1,0,kg,6,,TRUE,
2026-03-04,1,"Lower A","Mild Tightness","Barbell Squat","Compound","quadriceps; glutes",1,80,kg,5,7.5,TRUE,
2026-03-04,1,"Lower A","Mild Tightness","Plank","Core","abdominals",1,0,kg,0,,TRUE,60`;

const BODY = `# IronPulse workout import

Turn the user's workout records into one CSV file that the IronPulse app can import. The records may be typed notes, a photo or screenshot of a logbook, a spreadsheet, or another app's export.

## Output

Give back a single CSV file named \`ironpulse-import.csv\`, ready to download. If you can't create files, put the CSV in one code block so the user can save it. Don't add anything else inside the file.

The first line is exactly this header:

\`\`\`
Date,Week,Workout,JointComfort,Exercise,Block,PrimaryMuscles,SetNumber,Weight,Unit,Reps,RPE,Completed,Seconds
\`\`\`

Then one row for every set.

| Column | What goes in it |
|---|---|
| Date | The session date as YYYY-MM-DD. |
| Week | Week number of their training block, 1 to 12. Use 1 if unknown. |
| Workout | The session's name, e.g. "Push", "Upper A", "Leg day". Rows with the same Date and Workout become one session. |
| JointComfort | How the joints felt that session: \`Pain-Free\`, \`Mild Tightness\` or \`Flared Up\`. Use \`Pain-Free\` if not mentioned. |
| Exercise | The exercise name. Prefer the standard English name (see below). |
| Block | One of: \`Compound\`, \`Targeted Isolation\`, \`Core\`, \`Stamina & Cardio\`, \`Flexibility\`, \`Yoga\`, \`Rehab & Mobility\`. |
| PrimaryMuscles | Main muscles, lower case, separated by "; ", e.g. \`quadriceps; glutes\`. Use: abdominals, abductors, adductors, biceps, calves, chest, forearms, glutes, hamstrings, lats, lower back, middle back, neck, quadriceps, shoulders, traps, triceps. |
| SetNumber | 1, 2, 3… within that exercise in that session. |
| Weight | The load as a number, no unit. 0 for bodyweight. For added weight on bodyweight moves, the added weight. |
| Unit | \`kg\` or \`lbs\`, the same on every row. |
| Reps | Reps as a number. 0 for a timed set. |
| RPE | Effort from 1 to 10 if recorded, otherwise empty. "2 reps in reserve" is RPE 8. |
| Completed | \`TRUE\`, or \`FALSE\` for a set that was planned but not done. |
| Seconds | For timed sets (planks, carries, stretches, cardio), how long it lasted in seconds, e.g. 60 or 600. Empty for reps sets. |

## Exercise names

IronPulse matches names to its exercise library (the free-exercise-db list). An exact match brings in the right muscles, gear and picture, so use these names where they fit, for example: "Barbell Squat", "Barbell Deadlift", "Barbell Bench Press - Medium Grip", "Dumbbell Bench Press", "Standing Military Press", "Bent Over Barbell Row", "Pullups", "Chin-Up", "Wide-Grip Lat Pulldown", "Seated Cable Rows", "Leg Press", "Romanian Deadlift", "Barbell Hip Thrust", "Dumbbell Bicep Curl", "Triceps Pushdown", "Side Lateral Raise", "Plank". If you're not sure, keep the user's name for it. It still imports.

## Rules

- Never make up sets, weights or dates. If something important is missing (the year, the unit, which day a session was), ask once before writing the file, or state the assumption you made.
- "3x8 @ 60kg" means three rows: SetNumber 1, 2 and 3, each 60 kg and 8 reps.
- Drop warm-up sets only if the user asks.
- Put any field that contains a comma in double quotes. Write numbers without units or thousands separators.
- After the file, list in a few short lines what you assumed and anything you couldn't read.

## Example

\`\`\`csv
${EXAMPLE_CSV}
\`\`\`

## Importing

Tell the user: in IronPulse, open Settings, choose "Import a training file" and pick this file. IronPulse shows what it will add first; the workouts go into the profile that's open, and sessions it already has are skipped.`;

export const workoutImport: AiSkill = {
  id: "ironpulse-workout-import",
  title: "Bring in past workouts",
  summary: "Turns notes, a logbook photo or another app's export into a CSV that IronPulse can import.",
  tryWith: "Here's my training log from last month. Turn it into an IronPulse import file.",
  body: BODY,
  description:
    "Converts a user's workout records (typed notes, logbook photos, spreadsheets, other fitness apps' exports) into a CSV file that the IronPulse gym app imports. Use when the user wants to move past workouts into IronPulse or asks for an IronPulse import file.",
};
