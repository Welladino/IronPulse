/* Feedback from the Settings pop-up, sent through Netlify Forms.
   Netlify finds the form from the hidden <form name="feedback"> in index.html at deploy time, stores each
   message under Forms in the Netlify dashboard, and emails it if a form notification is set up there.
   Nothing else leaves the browser: no sheet data, no key, only what the person typed. */

export const FEEDBACK_MAX = 4000;

export async function sendFeedback(message: string, email: string): Promise<void> {
  const body = new URLSearchParams({
    "form-name": "feedback",
    message: message.slice(0, FEEDBACK_MAX),
    email: email.trim().slice(0, 200),
    "bot-field": "",
  });
  const res = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() });
  if (!res.ok) throw new Error(`Feedback not sent (${res.status})`);
}
