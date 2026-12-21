/* Form check: a prompt the user copies into any AI that can watch video, with their clip.
 * IronPulse never sees the video. The answer comes back in a fixed format so it can be pasted in and saved
 * (read by parseFormReply in src/training/formCheck.ts). Built from the user's own data, so it ships with the app. */
import type { UserProfile } from "../../types";
import type { FormGuide } from "../../training/formCheck";
import { movementLimits } from "../../planning/testDays";

interface FormPromptInput {
  profile: UserProfile;
  exerciseName: string;
  guide: FormGuide;
  /** The set being filmed, e.g. "80 kg × 5, RPE 8". */
  set?: string;
  /** The last fix the user was given for this lift, to check again. */
  lastFix?: string | null;
}

/** A piece of the prompt. `user` marks what came from the user's own data (highlighted on screen). */
type PromptPart = { text: string; user?: boolean };

const LEVER: Record<string, string> = { short: "short", average: "average", long: "long" };

export function formPromptParts({ profile, exerciseName, guide, set, lastFix }: FormPromptInput): PromptPart[] {
  const p: PromptPart[] = [];
  const t = (text: string) => p.push({ text });
  const u = (text: string) => p.push({ text, user: true });

  t("You're an experienced strength coach. Watch my video of a ");
  u(exerciseName);
  t(" and check my form.\n\n");

  const about = [`${profile.age}`, profile.experienceLevel?.toLowerCase()].filter(Boolean).join(", ");
  t("About me: ");
  u(about || "not given");
  t(".");
  const b = profile.body?.build;
  const build = b ? [b.thighs && `${LEVER[b.thighs]} thighs`, b.arms && `${LEVER[b.arms]} arms`, b.torso && `${LEVER[b.torso]} torso`].filter(Boolean).join(", ") : "";
  if (build) { t(" Build: "); u(build); t("."); }
  const limits = movementLimits(profile);
  if (limits.length) { t(" Movement limits: "); u(limits.join(", ").toLowerCase()); t("."); }
  const injuries = profile.injuries.filter((i) => i.active).map((i) => `${i.area.toLowerCase()}, ${i.severity.toLowerCase()}`);
  if (injuries.length) { t(" Injuries: "); u(injuries.join("; ")); t("."); }
  t("\n");
  if (set) { t("This set: "); u(set); t(". "); }
  t(`Filmed ${guide.view}.\n`);
  if (lastFix) { t("Last time I was told: "); u(`"${lastFix}"`); t(". Check that too.\n"); }

  t(`\nLook for:\n${guide.checklist.map((c) => `- ${c}`).join("\n")}\n`);
  if (guide.family.note) t(`\n${guide.family.note}\n`);
  t("\nIf you can't watch video, ask me for 3 screenshots: the start, the hardest point, and halfway back.\n");
  t("If part of my body is out of the frame, say so rather than guess.\n");
  t(`
Answer in exactly this format, one line each:
GOOD: one or two things I'm doing well
FIX 1: the most important fix, with one short cue
FIX 2: the next fix, or "none"
SAFETY: "none", or what could hurt and why
NEXT SET: one thing to try on my next set

This is a second opinion, not a replacement for a coach.`);
  return p;
}

export const formPrompt = (input: FormPromptInput) => formPromptParts(input).map((x) => x.text).join("");
