/* Feedback from the Settings pop-up, sent to this site's own /api/feedback (worker/index.ts), which stores it in a
   Cloudflare D1 database. Nothing else leaves the browser: no sheet data, no key, only what the person typed. */

export const FEEDBACK_MAX = 4000;

export async function sendFeedback(message: string, email: string): Promise<void> {
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // "website" is a hidden honeypot that only bots fill in.
    body: JSON.stringify({ message: message.slice(0, FEEDBACK_MAX), email: email.trim().slice(0, 200), website: "" }),
  });
  if (!res.ok) throw new Error(`Feedback not sent (${res.status})`);
}
