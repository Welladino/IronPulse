# Implementation Note

## Topic
- exercise-education: Phase 3 of the training-intelligence work (branch `training-intelligence`). It explains the plan, the order of each day, each movement's sets, reps and rest, and what a swap changes, using checked sources only. Follows [muscle-focus](2026-12-20_muscle-focus_note.md).

## Context
- The plan for Phase 3 asked for six things:
  - a rationale for the whole programme;
  - a reason for the order within a day (bench press before flyes);
  - reasons for each choice of exercise, sets, reps, rest and progression;
  - what a swap gives up;
  - explanations grounded in credible research;
  - no AI-written citations.
- Before this phase, the only explanation was the AI's one sentence per swap suggestion. No Guide article cited a source.

## Decision
- **Checked sources** (`src/content/evidence.ts`):
  - 19 studies and position stands. Each has a short name, title, journal, year, DOI and a one-line plain finding written by us.
  - All 19 were checked on 2026-12-20 against the public Crossref API (`https://api.crossref.org/works/<doi>`). Title, first author, year and journal all matched.
  - `PRINCIPLES` ties each idea the explanations use (volume, frequency, order, load and reps, rest, progression, phases, deload, warm-up, stretching last, cardio apart, stability, variation, selection) to its studies.
  - `corePractice` has no study and is shown as "Common coaching practice".
  - To add a study: look up its DOI on Crossref, check that the title and author match, add it with a modest one-line finding, then use its id in a principle. A unit test fails if a study is unused or a principle points to a missing one.
- **Reasons by rule, not by AI** (`lib/rationale.ts`):
  - `planRationale` covers:
    - the split and how often it trains each muscle on the strength days;
    - variation across splits;
    - the phases and lighter weeks;
    - progression;
    - the weekly set targets from the muscle focus (including the maintenance half and stability work);
    - how the cardio and warm-up or finisher tracks fit around the lifting.
  - `orderReason`: why a movement sits where it does.
    - The warm-up comes first.
    - Jumps and fast lifts come early.
    - The first big lift of the day goes first.
    - A single-joint move comes after the big lift that already worked the same muscle ("After Barbell Bench Press, which already worked your chest…").
    - A priority muscle's isolation work comes early.
    - Core and conditioning come later.
    - Stretches come last.
  - `orderWarnings`: flags a single-joint move placed before a big lift for the same muscle, unless that muscle is a priority.
  - `prescriptionReasons`:
    - what the movement trains (direct, helping, steadying);
    - why its rep range (heavy, moderate or light);
    - its sets and the muscle's total for the week against its target;
    - why its rest;
    - how to progress (top of the range with 1–2 reps left → add weight).
- **Swaps** (`lib/swapImpact.ts`). `swapImpact(from, to)` reports:
  - muscles kept, now only helping (about half the work), lost and gained;
  - a change of movement pattern;
  - a heavier or lighter loading;
  - machine or cable versus free weight;
  - one side at a time.
  - Its headline is "Same muscles and movement", "Similar: less …" or "Different muscles".
- **UI:**
  - `components/Reasons.tsx`: `ReasonList` shows the reasons. `SourceList` is folded under "Sources (n)" and shows the short name, title linked by DOI, journal and finding.
  - Routine step: a "Why this plan" card (`Plan/WhyCard.tsx`, folded by default).
  - The day shows a caution for order warnings.
  - The movement pop-up has a "Why it's here" section.
  - Swap pop-up (Plan and workout): each AI suggestion has a folded "What changes" with a tag.
  - Guide: a new article, "The research behind your plan". Its reference list is built from `evidence.ts` through a new `ArticleSection.links` field.
- **AI prompts:**
  - The coach prompt lists the checked studies (short name, journal, finding). It tells the coach to name only those, only for what each found, and never to invent a reference.
  - The swap prompt is told not to cite studies.

## Rationale
- Reasons worked out from the plan itself are the same every time, can be tested, and can't make up numbers. The AI still writes its own swap sentence and coach replies. It is held to the same list.
- Findings are short and modest (for example, "tended to", "went with"). They say what each paper found on average, so they don't overstate it.
- Sources are folded away so the reasons stay quick to read, and they are one tap away for anyone who wants them.

## Checks
- Typecheck clean, build OK, `npm test` 265 pass. That includes the new `tests/unit/rationale.test.ts` (12 tests):
  - every principle's studies exist, and every study is used;
  - DOIs are unique;
  - the coach prompt carries every study and the "never invent" rule;
  - each test profile gets plan reasons with at least 3 sources;
  - big lift first, fly after press, and the order warning (suppressed for a priority muscle);
  - prescription text;
  - swap results for bench → dumbbell bench (same), cable row → pull-up (upper back only helps, adds lats), and bench → flyes (lighter, single-joint).
- AI coach test (`npm run test:ai:coach`), asked why bench comes before flyes and why rest 3 minutes, with research:
  - It cited only Simão et al., 2012, ACSM 2009, Schoenfeld et al., 2016 and Grgic et al., 2018.
  - Each was cited for the finding listed, and nothing else was cited.
  - It added one physiological claim of its own (ATP-CP), with no citation.
- Not checked in the browser (the user does UI checks). The new UI to look at, on desktop 1440×900 and phone 390×844:
  - the Why this plan card (open and folded);
  - Why it's here in the movement pop-up;
  - the order caution on a day;
  - What changes in the swap pop-up;
  - the Guide article's reference list.

## Follow-ups
- The reasons use the full set targets even in lighter phases. The set line says the phase is lighter but still compares against the full target.
- Timed and yoga work get only a section-based reason, with no reasons for prescription.
- Hand-added movements outside the library get "the app doesn't know enough about it".

## Follow-up: no sources, glossary terms instead (2026-12-20)
- **Decision (user):** the studies shouldn't appear anywhere in the app. The ideas behind the reasons become glossary entries we write, and the coach uses those.
- **Changes:**
  - `src/content/evidence.ts`, the "Sources" list (`SourceList`), the Guide article "The research behind your plan" and `ArticleSection.links` are removed.
  - Nine new glossary terms in `lib/glossary.ts`: exercise order, rest between sets, rep range, reps in reserve, training frequency, direct and helping sets, stability work, exercise variation, cardio alongside lifting. Each points to an existing Guide article and section.
  - `PRINCIPLES` now lives in `lib/rationale.ts` and maps each idea to a glossary term. `ReasonList` marks gym terms in each reason and lists the terms under "More on this".
  - Reason wording no longer refers to trials or research.
  - The coach prompt carries the glossary definitions instead of the studies, and is told not to cite studies, papers or authors. The swap prompt has the same rule.
- **Checks:** `npm test` passes, including a test that every principle points to a real glossary term and that the coach prompt has the glossary and no study references. Coach AI test on DeepSeek V4.1 Flash, asked why bench comes before flyes and why rest 3 minutes, with research: it explained using the glossary terms and said it wouldn't invent studies.

## Follow-up: real muscle names and specific reasons (2026-12-23)
- **Why:** the reasons only named the broad groups ("Trains your rotator cuff directly", "deep core") and gave every exercise the muscle-building rep and rest lines, even rotator cuff work and timed holds.
- **Changes:**
  - New `src/catalogue/anatomy.ts`: the anatomical muscles in each of the 30 groups and what each group does, plus name rules that narrow a group for a movement (external rotation → infraspinatus and teres minor, incline press → upper chest, seated calf raise → soleus, hammer curl → brachialis and brachioradialis, and so on).
  - `prescriptionReasons` lists the muscles worked directly, the helpers and the stabilisers with those names, and explains stabilising groups ("Your deep core is the transversus abdominis, pelvic floor, diaphragm and multifidus. Their job is to…").
  - Stability-only exercises get light, slow reps, a short rest and progression by reps and tempo before weight. Timed holds get a hold line and progress by seconds. Big lifts under 2 minutes' rest no longer get the "smaller exercise" line.
  - Warm-up drills name the first lift they prepare for.
  - Two glossary terms, Rotator cuff and Deep core, so the words link to a definition. The coach prompt carries the glossary, so it now has these two as well.
- **Checks:** typecheck, build, `npm test` (331, with four new tests). The AI tests weren't run.
- **Follow-up still open:** timed holds use the hold line whatever the exercise (planks, wall sits); the narrowing rules cover common names only, and other movements show the whole group's muscles.
