/* Glossary: short definitions for the gym terms used across the app.
 * Each entry points into a Guide article (and optionally a section heading in it).
 * <Term> shows an entry as a tooltip; <TermText> finds entries in plain strings by name and aliases. */
// No import of the articles here: the glossary is used on every page, the articles only load with the Guide.

/** Anchor id for a section heading, used for deep links like /guide/pnf-stretching#how-to-do-it. */
export const sectionId = (heading: string) =>
  heading.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

type TermType = "Method" | "Effort" | "Planning" | "Movement" | "Goal" | "Recovery" | "Split" | "Concept";

export interface GlossaryTerm {
  id: string;
  name: string;
  /** Other words that mean this term in app text. Matched whole-word, case-insensitive. */
  aliases: string[];
  type: TermType;
  /** One or two sentences. */
  short: string;
  /** Numbers worth remembering, shown as chips. */
  facts?: string[];
  /** The Guide article that explains it, and optionally the section heading. */
  article: string;
  section?: string;
}

export const GLOSSARY: GlossaryTerm[] = [
  { id: "whtr", name: "Waist-to-height ratio", aliases: ["waist-to-height ratio", "waist to height"], type: "Concept", short: "Your waist divided by your height. Under 0.5 is the usual healthy range, whatever your height.", facts: ["Under 0.5"], article: "body-check", section: "Waist to height" },
  { id: "body-fat", name: "Body fat estimate", aliases: ["body fat", "body-fat"], type: "Concept", short: "An estimate from your height, waist and neck (US Navy formula). Usually within 3–4%; watch which way it moves rather than the exact number.", article: "body-check", section: "Body fat estimate" },
  { id: "lean-mass", name: "Lean mass", aliases: ["lean mass", "lean body mass"], type: "Concept", short: "Your weight minus the estimated fat: muscle, bone, organs and water.", article: "body-check", section: "Lean mass and FFMI" },
  { id: "ffmi", name: "FFMI · fat-free mass index", aliases: ["FFMI"], type: "Concept", short: "Lean mass divided by height squared, so people of different heights can compare. Most men who train sit around 19–22, most women 15–18.", facts: ["Men 19–22", "Women 15–18"], article: "body-check", section: "Lean mass and FFMI" },
  { id: "test-day", name: "Test day", aliases: ["test day", "test days"], type: "Planning", short: "An optional short day in your plan where you record one result per test. The AI gives each one a focus, such as mobility or strength. Turn it on under Tracks.", facts: ["Start of each phase, or every 4 weeks"], article: "body-check", section: "Test days" },
  { id: "e1rm", name: "Estimated 1RM", aliases: ["estimated 1RM", "e1RM", "1RM"], type: "Effort", short: "The most you could lift once, worked out from a hard set of about 5: weight × (1 + reps ÷ 30).", article: "body-check", section: "Estimated 1RM" },
  { id: "compound", name: "Compound lift", aliases: ["compound", "compounds", "compound lifts"], type: "Movement", short: "A movement that works several joints and muscles at once, like a squat, bench press or row. The heavy core of a session.", article: "progressive-overload", section: "Order each workout" },
  { id: "deload", name: "Deload", aliases: ["deload", "deloads", "deload week", "deload weeks"], type: "Planning", short: "A planned easier stretch, with fewer sets and lighter effort, so your body can catch up. You come back stronger, not weaker.", facts: ["Weeks 11–12", "One set fewer"], article: "quarter-phases", section: "Why the deload matters" },
  { id: "drop-set", name: "Drop set", aliases: ["drop set", "drop sets"], type: "Method", short: "Go to near failure, drop the weight by 20–30% straight away, and keep going. Lots of work in little time.", article: "supersets-drop-plyo", section: "Drop sets" },
  { id: "eccentric", name: "Eccentric", aliases: ["eccentric", "eccentrics", "slow eccentric"], type: "Method", short: "The lowering part of a lift. Slowing it to 3–4 seconds makes a lighter weight work harder and is kind to joints.", facts: ["3–4 s lowering"], article: "slow-eccentric-isometric" },
  { id: "hiit", name: "HIIT", aliases: ["HIIT", "intervals"], type: "Method", short: "High-intensity interval training: short hard efforts with rest between. Builds fitness fast but is tiring.", article: "stamina-cardio", section: "HIIT and conditioning circuits" },
  { id: "hrv", name: "HRV · heart rate variability", aliases: ["HRV"], type: "Recovery", short: "The small variation in time between heartbeats. Higher than your usual means well recovered; a few low days suggest stress or poor sleep.", facts: ["Watch the 7-day trend"], article: "recovery-signals", section: "HRV and resting heart rate" },
  { id: "hypertrophy", name: "Hypertrophy", aliases: ["hypertrophy"], type: "Goal", short: "Training to grow muscle: moderate loads for about 6–15 reps, taken close to failure, with enough weekly sets.", facts: ["10–20 sets / muscle / week"], article: "quarter-phases", section: "Volume: counting your work" },
  { id: "isolation", name: "Isolation exercise", aliases: ["isolation", "targeted isolation"], type: "Movement", short: "A movement for one joint and mostly one muscle, like a curl or lateral raise. Comes after the compound lifts.", article: "progressive-overload", section: "Order each workout" },
  { id: "isometric", name: "Isometric", aliases: ["isometric", "isometrics", "isometric pause", "isometric pauses"], type: "Method", short: "Holding a muscle under tension without moving the joint, like a wall sit. Easy on sore joints and good for tendons.", facts: ["30–45 s holds"], article: "slow-eccentric-isometric" },
  { id: "mobility", name: "Mobility", aliases: ["mobility"], type: "Concept", short: "Strength and control through a joint's range. Different from flexibility, which is how far it goes when pushed.", article: "flexibility-vs-mobility" },
  { id: "phase", name: "Phase", aliases: ["volume accumulation", "foundation & rehab", "peak intensity", "deload & recovery"], type: "Planning", short: "A block of weeks in your 12-week quarter with one main job: learn, build volume, push intensity, or recover.", facts: ["4 phases in 12 weeks"], article: "quarter-phases", section: "What each phase does" },
  { id: "plyometrics", name: "Plyometrics", aliases: ["plyometrics", "plyometric", "plyos", "plyo"], type: "Method", short: "Fast jumps, bounds and throws that train power, like box jumps. Do them fresh, early in the session.", article: "supersets-drop-plyo", section: "Plyometrics and power" },
  { id: "pnf", name: "PNF stretching", aliases: ["PNF", "PNF stretching", "contract-relax", "contract–relax"], type: "Method", short: "Contract the stretched muscle gently for 6 s, relax, then sink a little deeper. Gets more range than a passive hold.", facts: ["10 s → 6 s → 20–30 s", "2–3 rounds"], article: "pnf-stretching" },
  { id: "prehab", name: "Prehab", aliases: ["prehab"], type: "Recovery", short: "Short, light drills that strengthen an area before it gets hurt, or protect one that's healing. Done in the warm-up.", article: "prehab-rehab" },
  { id: "progressive-overload", name: "Progressive overload", aliases: ["progressive overload"], type: "Planning", short: "Raising the demand in small steps over weeks: a little more weight, one more rep or one more set.", article: "progressive-overload", section: "A simple progression rule" },
  { id: "rehab", name: "Rehab", aliases: ["rehab", "injury rehab"], type: "Recovery", short: "Getting an injured area working again with lighter, slower, targeted work, while you keep training around it.", article: "prehab-rehab", section: "The traffic-light rule" },
  { id: "rpe", name: "RPE · rate of perceived exertion", aliases: ["RPE"], type: "Effort", short: "How hard a set felt, from 1 to 10. RPE 8 means you could have done about 2 more clean reps.", facts: ["7–8.5 for working sets"], article: "progressive-overload", section: "Use RPE to judge effort" },
  { id: "superset", name: "Superset", aliases: ["superset", "supersets"], type: "Method", short: "Two exercises back to back with no rest between, usually for different muscles. Saves time without losing quality.", article: "supersets-drop-plyo", section: "Supersets (A1 / A2)" },
  { id: "tempo", name: "Tempo", aliases: ["tempo", "3–1–1 tempo", "3-1-1 tempo"], type: "Method", short: "How fast each part of a rep goes. 3–1–1 means lower for 3 s, pause 1 s, lift in 1 s.", facts: ["3–1–1"], article: "slow-eccentric-isometric", section: "How to run a 3–1–1 tempo" },
  { id: "volume", name: "Training volume", aliases: ["training volume", "working set", "working sets"], type: "Planning", short: "How much work you do, usually counted as hard sets per muscle per week.", facts: ["10–20 sets / muscle / week"], article: "quarter-phases", section: "Volume: counting your work" },
  { id: "warm-up", name: "Warm-up", aliases: ["warm-up", "warm up", "ramp-up sets"], type: "Concept", short: "Five to ten minutes: raise your temperature, move the joints you'll load, then ramp up to working weight.", facts: ["5–10 min", "2–4 ramp-up sets"], article: "warm-up", section: "The three-step structure" },
  { id: "zone-2", name: "Zone 2", aliases: ["zone 2"], type: "Method", short: "Easy, steady cardio where you can still hold a conversation. Builds the aerobic base that helps recovery.", article: "stamina-cardio", section: "Zone 2: the aerobic base" },
  { id: "exercise-order", name: "Exercise order", aliases: ["exercise order", "order of exercises"], type: "Planning", short: "What comes first in a session gets your best effort. Warm up, then jumps and big multi-joint lifts, then smaller single-joint work, then core, cardio and long stretches. Put a priority muscle earlier if you want it to get your freshest sets.", article: "progressive-overload", section: "Order each workout" },
  { id: "rest-periods", name: "Rest between sets", aliases: ["rest periods", "rest between sets"], type: "Effort", short: "Rest long enough to do your next set well: about 2–3 minutes after heavy multi-joint sets, 60–90 seconds after smaller exercises. Cutting rest short on heavy sets costs you reps and weight.", facts: ["Heavy: 2–3 min", "Small: 60–90 s"], article: "progressive-overload", section: "A simple progression rule" },
  { id: "rep-range", name: "Rep range", aliases: ["rep range", "rep ranges"], type: "Effort", short: "Low reps (about 1–6) with heavy weights build the most maximum strength. Moderate (6–15) and even higher reps build muscle too, as long as each set ends close to your limit.", facts: ["Strength: 1–6", "Muscle: 6–15+"], article: "progressive-overload", section: "A simple progression rule" },
  { id: "rir", name: "Reps in reserve", aliases: ["reps in reserve", "RIR", "reps left in the tank"], type: "Effort", short: "How many more reps you could have done when you stopped a set. Most working sets should end with 1–3 left; when you hit the top of your rep range with that, add weight.", facts: ["1–3 left"], article: "progressive-overload", section: "Use RPE to judge effort" },
  { id: "training-frequency", name: "Training frequency", aliases: ["training frequency", "twice a week"], type: "Planning", short: "How often each muscle is trained in a week. Twice or more usually builds more than once a week, for the same total sets, because the work is spread over fresher sessions.", facts: ["2+ times a week"], article: "upper-lower-fullbody" },
  { id: "direct-sets", name: "Direct and helping sets", aliases: ["direct sets", "helping sets", "indirect sets"], type: "Planning", short: "A set counts in full for the muscles an exercise trains directly, and about half for the muscles that help (a bench press is direct for chest, helping for triceps). Muscles that only hold you steady aren't counted.", article: "quarter-phases", section: "Volume: counting your work" },
  { id: "rotator-cuff", name: "Rotator cuff", aliases: ["rotator cuff"], type: "Concept", short: "Four small muscles round the shoulder blade: supraspinatus, infraspinatus, teres minor and subscapularis. They keep the ball of the upper arm centred in its socket while bigger muscles press and pull.", article: "prehab-rehab" },
  { id: "deep-core", name: "Deep core", aliases: ["deep core"], type: "Concept", short: "The layer under the six-pack muscles: mainly the transversus abdominis, which wraps the trunk like a corset, working with the pelvic floor, the diaphragm and the multifidus along the spine. Bracing it keeps the spine steady when you lift, carry or breathe hard.", article: "prehab-rehab" },
  { id: "stability-work", name: "Stability work", aliases: ["stability work", "stability muscles"], type: "Recovery", short: "A few sets a week for small muscles that keep joints steady: rotator cuff, glute medius, hip adductors and obliques. Strong ones help keep shoulders, hips and knees out of trouble.", facts: ["2–3 sets each a week"], article: "prehab-rehab" },
  { id: "exercise-variation", name: "Exercise variation", aliases: ["exercise variation", "variation"], type: "Planning", short: "Changing some exercises over the weeks works muscles from new angles, but changing the main lifts too often slows strength gains, because you keep re-learning them. Keep main lifts for a few weeks at a time.", article: "quarter-phases", section: "What each phase does" },
  { id: "concurrent-training", name: "Cardio alongside lifting", aliases: ["concurrent training", "cardio alongside lifting"], type: "Planning", short: "Cardio and lifting mix well with a little planning: do lifting first or on a different day, keep hard cardio away from heavy leg days, and favour cycling or easy zone 2 over lots of hard running.", article: "stamina-cardio", section: "Fitting it around lifting" },
  { id: "ppl", name: "Push / pull / legs", aliases: ["push / pull / legs", "push/pull/legs", "ppl"], type: "Split", short: "Three training days: pressing muscles, pulling muscles, then legs. Run once or twice a week.", article: "ppl-split" },
  { id: "upper-lower", name: "Upper / lower split", aliases: ["upper / lower", "upper/lower", "upper / lower split"], type: "Split", short: "Alternate upper-body and lower-body days, usually four days a week.", article: "upper-lower-fullbody", section: "Upper / lower (4 days)" },
];

export const GLOSSARY_BY_ID = new Map(GLOSSARY.map((t) => [t.id, t]));

/** Glossary entries sorted A–Z by name. */
export const GLOSSARY_AZ = [...GLOSSARY].sort((a, b) => a.name.localeCompare(b.name));

/** Where a term's link goes: the article, and the section anchor if it names one. */
export function termTarget(term: GlossaryTerm): { article: string; section?: string } {
  return { article: term.article, section: term.section ? sectionId(term.section) : undefined };
}

/** The glossary terms an article explains (those that point at it). */
export const termsForArticle = (articleId: string) => GLOSSARY.filter((t) => t.article === articleId);

// --- Finding terms in plain text -------------------------------------------

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ALIASES = GLOSSARY.flatMap((t) => t.aliases.map((a) => ({ alias: a, id: t.id }))).sort((a, b) => b.alias.length - a.alias.length);
const MATCHER = new RegExp(`(?<![\\w-])(${ALIASES.map((a) => escape(a.alias)).join("|")})(?![\\w-])`, "gi");
const ID_OF = new Map(ALIASES.map((a) => [a.alias.toLowerCase(), a.id]));

type TermPiece = string | { id: string; text: string };

/** Split text into plain strings and term matches. Only the first mention of each term is marked; `skip` lists ids already marked nearby. */
export function splitTerms(text: string, skip: Set<string> = new Set()): TermPiece[] {
  const out: TermPiece[] = [];
  const seen = new Set(skip);
  let last = 0;
  for (const m of text.matchAll(MATCHER)) {
    const id = ID_OF.get(m[0].toLowerCase());
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push({ id, text: m[0] });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
