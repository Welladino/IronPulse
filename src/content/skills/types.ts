/** A skill people add to their own AI tool (Claude, ChatGPT, Gemini…) to make files IronPulse can use. */
export interface AiSkill {
  /** Lower-case, hyphenated: the skill's name and its folder name. */
  id: string;
  title: string;
  /** One line for the list in the app. */
  summary: string;
  /** When the AI tool should use it (the SKILL.md description). */
  description: string;
  /** A first message to try once it's added. */
  tryWith: string;
  /** The instructions, in Markdown. */
  body: string;
}

/** The SKILL.md file: front matter, then the instructions. */
export const skillFile = (s: AiSkill) => `---\nname: ${s.id}\ndescription: ${s.description}\n---\n\n${s.body}\n`;
