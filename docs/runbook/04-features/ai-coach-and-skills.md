# AI coach and skills

## AI coach (`components/AiCoachTab.tsx`)

One running chat per profile, saved with the profile and synced to the sheet's Chat tab.

- Each message sends the coach prompt (`ai/prompts/coach.ts`) with the profile, goals, injuries (including the user's own description), the current plan and week, recent workouts, and the last 10 messages.
- Replies are shown with `ui/RichText`: paragraphs, bullet and numbered lists, headings, bold and italic. It never renders HTML from the reply, so a reply can't inject code. Glossary terms are marked, once per reply.
- "Clear" empties the chat on every device after the next sync.
- In demo mode, replies are canned (`demo/coach.ts`).

## Skills for your AI (`components/AiSkills.tsx`, `content/skills/`)

Instructions a user adds to the AI tool they already use (Claude, ChatGPT, Gemini) so it makes files IronPulse can import. Open them from "Skills for your AI" on the coach page.

- **Copy prompt:** the instructions, to paste into ChatGPT, Gemini, a custom GPT or a Gem.
- **Download SKILL.md:** the same instructions with a name and description at the top, the format Claude uses for skills. The user puts it in a folder named after the skill, zips it and uploads it in Claude's settings.
- Nothing is sent anywhere from this pop-up.

### Skills today

| Skill | Makes | Imported in |
|---|---|---|
| `ironpulse-workout-import` | A workout CSV from notes, logbook photos or another app's export | Settings → "Import a JSON backup or CSV workouts" |

### Adding a skill

1. Add `src/content/skills/<name>.ts` exporting an `AiSkill` (`content/skills/types.ts`): id, title, summary, description (when the AI should use it), a first message to try, and the instructions in Markdown.
2. List it in `content/skills/index.ts`.
3. If it makes a file the app imports, put an example in it and check the example with the app's own importer (see `tests/integration/skills.ts`), so the skill and the importer can't drift apart.

The workout CSV columns are defined by `exportProfileToCSV` and `parseCSVToWorkouts` in `lib/storage.ts`. Change the skill when those change.
