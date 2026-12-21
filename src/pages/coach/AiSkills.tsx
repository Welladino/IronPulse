/* "Skills for your own AI": instructions people add to Claude, ChatGPT or Gemini so it makes files IronPulse
 * can import. The skills live in src/content/skills/. Shown from the AI coach page. */
import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { AI_SKILLS, AiSkill, skillFile } from "../../content/skills";
import { Button, Modal } from "../../components/ui";

function SkillRow({ skill }: { skill: AiSkill }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(skill.body);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* Clipboard blocked: the download still works. */
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([skillFile(skill)], { type: "text/markdown" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "SKILL.md" });
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section className="ip-skill">
      <div className="ip-skill-h">
        <b>{skill.title}</b>
        <span>{skill.summary}</span>
      </div>
      <div className="ip-skill-acts">
        <Button size="sm" variant="primary" icon={copied ? Check : Copy} onClick={copy}>{copied ? "Copied" : "Copy prompt"}</Button>
        <Button size="sm" variant="secondary" icon={Download} onClick={download}>Download SKILL.md</Button>
      </div>
      <p className="ip-skill-try">Then try: “{skill.tryWith}”</p>
    </section>
  );
}

export function AiSkillsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" eyebrow="AI coach" title="Skills for your own AI" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
      <p className="ip-modal-lede">Add these to the AI you already use, and it can read your training file, talk it through with you, and make files IronPulse imports. Nothing is sent from here: you copy or download the instructions.</p>
      <ol className="ip-skill-how">
        <li><b>Claude:</b> download SKILL.md, put it in a folder named after the skill, zip the folder, and upload it as a skill in Claude's settings.</li>
        <li><b>ChatGPT or Gemini:</b> copy the prompt and paste it into a chat, a custom GPT or a Gem.</li>
        <li>Import the file the AI gives you in Settings, under “Import a JSON backup or CSV workouts”.</li>
      </ol>
      {AI_SKILLS.map((s) => <SkillRow key={s.id} skill={s} />)}
    </Modal>
  );
}
