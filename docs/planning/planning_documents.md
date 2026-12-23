# Planning documents

Where we record what we look into and what we decide while building IronPulse.

## Structure

- `docs/planning/research/`: research briefs. The question, options considered, and a recommendation.
- `docs/planning/research/mockups/`: HTML mockups (plain HTML, open in a browser). Name new ones `YYYY-MM-DD_topic-slug.html`. Delete them once the work is built or dropped; older mockups are in git history only (all removed on 2026-12-23).
- `docs/planning/notes/`: implementation notes. The decision made, why, and what changed.
- `docs/planning/templates/`: templates for the above.
- `docs/architecture/`: how IronPulse works today. Updated in place, not dated.
- `docs/runbook/`: how-to guides (setup, deploying, running checks).
- `docs/archive/`: finished or replaced planning docs, moved here when done.

## File naming

- `YYYY-MM-DD_topic-slug_research.md`
- `YYYY-MM-DD_topic-slug_note.md`

## Workflow

1. An open question or a decision to make: start a research brief from `templates/RESEARCH_BRIEF_TEMPLATE.md`.
2. Decision made or work done: write a note from `templates/IMPLEMENTATION_NOTE_TEMPLATE.md` in `notes/`.
3. If a later decision changes an earlier one, don't rewrite the old note. Add a new note that points to it.
4. Add each brief or note to its index below.

## Research index

| Date | Brief | Status |
|---|---|---|
| 2026-12-21 | [Mobility and yoga tracks](research/2026-12-21_mobility-and-yoga-tracks_research.md) | Decided and built: yoga dropped, Yoga track is now Stretching, 10 band mobility moves added |
| 2026-12-18 | [Exercise selection and weekly rotation](research/2026-12-18_exercise-selection-and-rotation_research.md) | Decided: all 5 steps built (whole list, tags, filtered list, weekly rotation, timed sets) |
| 2026-12-17 | [Top row layout for Workout and Plan](research/2026-12-17_top-row-layout_research.md) | Replaced: built as Plan overview and Workout day cards |
| 2026-12-17 | [Owner check at sign-in](research/2026-12-17_owner-check-signin_research.md) | Fix built (clearer refusal page, `OWNER_EMAIL` pin) |

## Notes index

| Date | Note | Topic |
|---|---|---|
| 2026-12-23 | [Drop saved Yoga tracks and their sessions](notes/2026-12-23_drop-yoga-tracks_note.md) | drop-yoga-tracks |
| 2026-12-23 | [Landing page redesign: minimal, always Night, FAQ kept](notes/2026-12-23_landing-redesign_note.md) | landing-redesign |
| 2026-12-22 | [Move and swap sessions](notes/2026-12-22_move-and-swap-sessions_note.md) | move-and-swap-sessions |
| 2026-12-20 | [Exercise education: reasons and checked sources](notes/2026-12-20_exercise-education_note.md) | exercise-education |
| 2026-12-20 | [Muscle focus, finer muscles and coverage](notes/2026-12-20_muscle-focus_note.md) | muscle-focus |
| 2026-12-20 | [Planner fixes: splits, rehab placement, test days, routine check](notes/2026-12-20_planner-fixes_note.md) | planner-fixes |
| 2026-12-21 | [Routine built in waves; rebuilds ask only for their part](notes/2026-12-21_routine-in-waves_note.md) | routine-in-waves |
| 2026-12-21 | [Code layout: src grouped by what each part does](notes/2026-12-21_code-layout_note.md) | code-layout |
| 2026-12-22 | [Routine step: rehab moves no longer blocked, day cards in a row, AI summary moved](notes/2026-12-22_routine-step-tidy_note.md) | routine-step-tidy |
| 2026-12-22 | [Rebuild this day pop-up, rebuild from the next session, 500-character notes, AI log removed](notes/2026-12-22_rebuild-options-and-notes_note.md) | rebuild-options-and-notes |
| 2026-12-17 | [Landing page spacing and setup help](notes/2026-12-17_landing-setup-help_note.md) | landing-setup-help |
| 2026-12-18 | [Blog: bullets and AI wording](notes/2026-12-18_blog-ai-wording_note.md) | blog-ai-wording |
| 2026-12-18 | [Move to Cloudflare](notes/2026-12-18_move-to-cloudflare_note.md) | move-to-cloudflare |
| 2026-12-18 | [Coach plan, licence and phone fixes](notes/2026-12-18_coach-plan-licence-mobile_note.md) | coach-plan-licence-mobile |
| 2026-12-18 | [Settings and calendar fixes](notes/2026-12-18_settings-and-calendar-fixes_note.md) | settings-and-calendar-fixes |
| 2026-12-18 | [Plan and workout tweaks](notes/2026-12-18_plan-workout-tweaks_note.md) | plan-workout-tweaks |
| 2026-12-18 | [Timed sets](notes/2026-12-18_timed-sets_note.md) | timed-sets |
| 2026-12-18 | [Weekly rotation](notes/2026-12-18_weekly-rotation_note.md) | weekly-rotation |
| 2026-12-18 | [Filtered exercise list for the routine](notes/2026-12-18_routine-pick_note.md) | routine-pick |
| 2026-12-18 | [Exercise tags](notes/2026-12-18_exercise-tags_note.md) | exercise-tags |
| 2026-12-18 | [Whole exercise list for the AI](notes/2026-12-18_exercise-catalogue-spread_note.md) | exercise-catalogue-spread |
| 2026-12-18 | [OpenRouter as a second AI provider](notes/2026-12-18_openrouter-provider_note.md) | openrouter-provider |
| 2026-12-18 | [Page stuck without scrolling](notes/2026-12-18_scroll-lock_note.md) | scroll-lock |
| 2026-12-17 | [New round and training days](notes/2026-12-17_new-round-and-training-days_note.md) | new-round-and-training-days |
| 2026-12-17 | [Code clean-up](notes/2026-12-17_code-cleanup_note.md) | code-cleanup |
| 2026-12-12 | [Landing page and demo mode](notes/2026-12-12_landing-page-and-demo.md) | landing-page-and-demo |
| 2026-12-12 | [Settings, coach page and phone check](notes/2026-12-12_settings-coach-and-mobile-check.md) | settings-coach-and-mobile-check |
| 2026-12-16 | [Template copy and empty start](notes/2026-12-16_template-copy-and-empty-start_note.md) | template-copy-and-empty-start |
| 2026-12-16 | [Body check and test days](notes/2026-12-16_body-check-and-test-days_note.md) | body-check-and-test-days |
| 2026-12-16 | [Form check](notes/2026-12-16_form-check_note.md) | form-check |
| 2026-12-16 | [Test days in Tracks](notes/2026-12-16_test-days-in-tracks_note.md) | test-days-in-tracks |

## Archive index

| Date | Document | Why archived |
|---|---|---|
| 2026-12-23 | [Feedback to GitHub issues; Firebase sign-in](../archive/2026-12-22_feedback-issues-and-firebase-auth_research.md) | Google sign-in built, then removed; manual sign-in stays ([note](../archive/2026-12-22_google-signin_note.md)) |
| 2026-12-23 | [Sign in with Google (dropped)](../archive/2026-12-22_google-signin_note.md) | Feature removed on 2026-12-23 |
| 2026-12-23 | [Watch and iPhone shortcuts](../archive/2026-12-22_watch-shortcuts_research.md) | Watch shortcut built, then removed (shortcut file format too hard to get right) |
| 2026-12-23 | [Watch shortcut: built, then dropped](../archive/2026-12-22_watch-shortcut_note.md) | Feature removed on 2026-12-22 |
