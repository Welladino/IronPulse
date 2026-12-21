# AI coach and skills

## AI coach (`pages/coach/AiCoachTab.tsx`)

One running chat per profile, saved with the profile and synced to the sheet's Chat tab.

- Each message sends the coach prompt (`ai/prompts/coach.ts`) with the profile, goals, injuries (including the user's own description), body and movement notes from the body check, the movement checks and test days, the current plan and week, recent workouts, and the last 10 messages.
- **The built plan** (`ai/coachPlan.ts`, `coachPlanText`): today's date, the start date and which weekday weeks start on, this week's sessions with their day, date, exercises, sets and reps and whether they're done or skipped (after moves), then all 12 weeks with each session's weekday and exercises. It reads through `weekSessions`, so it includes each phase's own days, the weekly rotation, week-only versions and test days. Weeks that repeat the week before are folded together, and it's capped at 14,000 characters (about 4,000 for the demo).
- **Training ideas:** the prompt carries the glossary's definitions (`content/glossary.ts`, all but the body-measurement terms) and tells the coach to explain with them, in its own words, and not to cite studies, papers or authors or make up a reference. The swap prompt has the same no-citation rule.
- Replies are shown with `ui/RichText`: paragraphs, bullet and numbered lists, headings, bold and italic. It never renders HTML from the reply, so a reply can't inject code. Glossary terms are marked, once per reply.
- "Clear" empties the chat on every device after the next sync.
- In demo mode, replies are canned (`demo/coach.ts`).

## Skills for your AI (`pages/coach/AiSkills.tsx`, `content/skills/`)

Instructions a user adds to the AI tool they already use (Claude, ChatGPT, Gemini) so it makes files IronPulse can import. Open them from "Skills for your AI" on the coach page.

- **Copy prompt:** the instructions, to paste into ChatGPT, Gemini, a custom GPT or a Gem.
- **Download SKILL.md:** the same instructions with a name and description at the top, the format Claude uses for skills. The user puts it in a folder named after the skill, zips it and uploads it in Claude's settings.
- Nothing is sent anywhere from this pop-up.

### Skills today

| Skill | Makes | Imported in |
|---|---|---|
| `ironpulse-training-coach` | Reads the user's training file, coaches them on changes, and returns an updated training file. Points the AI at the exercise library on GitHub (`yuhonas/free-exercise-db`) for exact names and ids | Settings → "Import a training file" |
| `ironpulse-workout-import` | A workout CSV from notes, logbook photos or another app's export | Settings → "Import a training file" |

The in-app AI coach only chats: it sees the profile, the whole built plan and recent workouts but can't change the routine and doesn't get the exercise library. The training coach skill is the way to change a routine with an outside AI.

### Adding a skill

1. Add `src/content/skills/<name>.ts` exporting an `AiSkill` (`content/skills/types.ts`): id, title, summary, description (when the AI should use it), a first message to try, and the instructions in Markdown.
2. List it in `content/skills/index.ts`.
3. If it makes a file the app imports, put an example in it and check the example with the app's own importer (see `tests/integration/skills.ts`), so the skill and the importer can't drift apart.

The workout CSV columns are defined by `exportProfileToCSV` and `parseCSVToWorkouts` in `data/storage.ts`; the training file by `data/trainingFile.ts`. Change the skills when those change. `tests/unit/data/trainingFile.test.ts` imports the training coach's example.
