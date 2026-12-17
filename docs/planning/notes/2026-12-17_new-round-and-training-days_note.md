# Implementation Note

## Topic
- new-round-and-training-days

## Context
- The user asked how to start their 12 weeks again, and whether the AI looks at past training when it builds the next 12 weeks. It didn't: the routine prompt only had the profile, tracks, phases, injuries, body check and latest movement check.
- They also asked for a GitHub-style graph of training days, a highlight in place of the outline on the set to do now, and the removal of **Spread them for me**, which didn't seem to work.

## Decision
- **Start a new 12 weeks** on Plan → Calendar, next to Start week. It opens a pop-up that says what stays and what starts fresh.
  - `restartQuarter()` in `lib/plan.ts` sets week 1 to this Monday, sets `currentWeek` to 1, and clears the old round's one-week moves (`weekMoves`) and own-week routines (`weekRoutines`).
  - The routine, tracks, phases and workout history stay.
  - It saves `quarterPlan.startedAt`, and `doneInWeek()` only counts workouts on or after that date. Without it, last round's week 1 would show as done in the new week 1, because done days match on `weekNumber`.
  - A toast offers Undo.
- **History summary for the routine AI:** `trainingSummary()` in `lib/trainingSummary.ts` turns the last 12 weeks into a few plain lines. The routine prompt adds them under "RECENT TRAINING" only when there are any. The lines cover:
  - sessions a week, against the plan;
  - the routine days done least;
  - joint comfort, and which days flared up;
  - the first and latest top set of up to 8 main lifts;
  - average RPE;
  - each test's earlier and latest result.
- **Training days graph** (`Progress/ActivityGraph.tsx`) on the Progress overview, under the stat tiles.
  - 53 weeks, one column per week with Monday on top, shaded green by completed sets: under 10, 10–19, 20 or more.
  - On phones it scrolls sideways and starts at today.
  - Tapping a day shows the day, its session names and how many sets.
- **Set to do now:** a lime (`--volt-soft`) band behind the row, in place of the black outline, on desktop and phone. The set number turns lime ink.
- **Removed** the Spread them for me button and `spreadTrackDays()`. Days are still filled in automatically when a track is turned on (`withTrackDays`).

## Rationale
- The restart reuses the existing start week and current week settings, and adds one field (`startedAt`) rather than a new history model.
- The summary is a short list of numbers the AI can act on, not raw workouts, so the prompt stays small. Each line is capped at 900 characters.
- The graph uses the same green as done days on the calendar, so "done" looks the same everywhere.

## Impact
- New tests:
  - `tests/unit/sessionEdits.test.ts`: done days across rounds, and the restart.
  - `tests/unit/trainingSummary.test.ts`: the summary, the prompt section, and the graph's layout and shading.
  - 147 tests pass.
- `npm run test:ai:routine` was tried twice and Gemini answered HTTP 503 (high demand) both times, so the real-AI check is still to do. Its fixed input has no training history either, so it would only show that the prompt without the new section still works.
- Docs updated:
  - runbook pages: Plan (Routine, Calendar) and Progress;
  - blog post `ai-plan`.

## Follow-Ups
- Phase planning (`aiPlanProgression`) and test day planning could get the same summary later.

## Follow-up: window, Night colours, green highlight and raised buttons (same day)
- **Restart pop-up:** its list now shows bullets (the CSS reset had removed them), and Start a new 12 weeks is a lime `primary` button.
- **Training days window:** it was a fixed 53 weeks. It now runs from the plan's week 1 (or the first workout, if earlier) to the end of the 12 weeks, at least 12 and at most 53 weeks, so it grows with each round. Days still to come are outlined. Windows of 16 weeks or less get 26px squares, and those up to 30 weeks get 18px.
- **Night theme:** the squares were mixed with `--surface-2`, which almost matches the Night card. They're now mixed from `--ink` and `--card`, so empty days and the three greens show in both themes.
- **Set to do now:** the band is now the graph's mid green (`--success` 30% over the card) instead of lime.
- **Raised (neumorphic) buttons everywhere:** `primary` and the default button were already raised; everything else had drifted to flat or outlined. Now raised:
  - `ghost` and `danger-ghost` buttons;
  - chips and page numbers (later flat rules in their CSS had overridden the raised ones);
  - section tabs, day tabs, weekday picks, example prompts, workout choices, the set tick and delete circles, blog filters, related guide links and Sign out.
  - The segmented control is a sunken well, and its chosen segment fills ink and stands up.
  - Chosen or pressed buttons sink (`--shadow-inset`) or fill ink.
  - Form fields stay outlined.

## Follow-up: back to a full year, lime buttons, highlighted row (same day)
- **Training days:** the plan-sized window left the card mostly empty. It's a full year again (53 weeks), and the squares now share the card's width (11–24px each), so the year fills a desktop card. The plan stays visible: the grid ends with week 12 of the current round when that's later than this week, and a lime "This 12 weeks" bar sits under those columns.
- **Lime buttons:** `primary` buttons had a dark 1px ring (`--volt-edge`), which read as a flat outline. The ring is gone, so they're raised like the rest, with a light top edge and a soft shade underneath. Two page rules that brought the ring back (Plan card asides, the Guide's "yours" card) were removed.
- **Set to do now:** on the green band, the raised shadow's light half looked blurry around the tick and delete buttons. In that row they use a plain drop shadow instead.

## Follow-up: tabs back to plain, no halo on dark cards (same day)
- **Segmented tabs:** the sunken-well style looked off at normal zoom. They're plain tabs again: a thin rounded frame on the card, with the chosen tab filled ink. The corners are now 10px for the frame and 7px for each tab, there's a light hover, and a focus ring for keyboard use.
- **Buttons on dark header bands** (Plan cards, the Guide's "yours" card): the raised shadow's light half showed as a glowing halo there. The rules I removed in the previous follow-up had been suppressing it. Buttons in those places now get a plain drop shadow, and ghost buttons there get a faint fill in the band's text colour.

## Follow-up: first graph design back, this-year count, lime pressed state (same day)
- **Training days:** this goes back to the first design, as the user asked: the last 53 weeks ending this week, with fixed 13px squares (15px from 1280px wide), centred. The plan-round bar and the squares that grew to fill the card are gone. The Night colours stay. The line under the title now counts days trained in the current calendar year, plus how many weeks had training (`yearToDate`), instead of "in the last year".
- **Finish looked sunken while its sheet was open:** Finish is a toggle (`aria-pressed`), and the generic pressed style (`--shadow-inset`, made for grey buttons) gave the lime button a heavy sunken look. Lime buttons now have their own pressed state for both `:active` and `aria-pressed="true"`: a slightly darker lime with a soft inner shadow.

## Follow-up: loading spinner for the sheet (same day)
- **New `ui/Spinner`:** a lucide loader that spins, with an optional label (shown, or for screen readers only). Its CSS also makes every `Loader2` icon spin. They hadn't been spinning at all, including the ones in "Logging…" and "Syncing" buttons; they now turn more slowly when reduced motion is on.
- **First sync on a device:** with no `lastSheetSyncAt` yet, `App.tsx` shows a "Loading your training" card in place of the page until the sheet's data arrives, or until the sync fails or goes offline.
- **Later syncs:** a small raised "Syncing" badge with a spinner sits in the top bar, before the info button. On phones it's the icon alone.
