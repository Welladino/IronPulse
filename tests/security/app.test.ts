/* Security tests for the web app: the page's security policy, what it stores where, and text from outside
 * (AI replies, exercise names) that could carry code or spreadsheet formulas. */
import "../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { storage } from "../helpers/browser";
import { setSession, setScriptUrl } from "../../src/data/bridge";
import { csvSafe, exportProfileToCSV, parseCSVToWorkouts, createBlankProfile } from "../../src/data/storage";
import { RichText } from "../../src/components/ui/RichText/RichText";
import { EXERCISE_DB_URL } from "../../src/catalogue/load";

const ROOT = join(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const csp = /Content-Security-Policy: (.+)/.exec(read("public/_headers"))![1];
const directive = (name: string) => (csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(name + " ")) ?? "").split(/\s+/).slice(1);

describe("security policy (public/_headers)", () => {
  it("runs no inline or eval'd scripts except the theme script, allowed by its exact hash", () => {
    const scriptSrc = directive("script-src");
    assert.ok(!scriptSrc.includes("'unsafe-inline'") && !scriptSrc.includes("'unsafe-eval'"));
    const inline = [...read("index.html").matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.equal(inline.length, 1, "one inline script in index.html");
    const hash = `'sha256-${createHash("sha256").update(inline[0]).digest("base64")}'`;
    assert.ok(scriptSrc.includes(hash), `CSP must list ${hash}; update public/_headers after editing the theme script`);
  });

  it("can't be framed, and loads no plugins", () => {
    assert.deepEqual(directive("frame-ancestors"), ["'none'"]);
    assert.deepEqual(directive("object-src"), ["'none'"]);
    // The only frames: Google's sign-in button and pop-up, and only from its /gsi/ path.
    assert.deepEqual(directive("frame-src"), ["https://accounts.google.com/gsi/"]);
  });

  it("allows Google's sign-in script by its exact address, nothing wider", () => {
    const google = csp.match(/https:\/\/accounts\.google\.com[^\s;]*/g) ?? [];
    for (const u of google) assert.ok(u.startsWith("https://accounts.google.com/gsi/"), u);
    assert.ok(directive("script-src").includes("https://accounts.google.com/gsi/client"));
    assert.ok(!directive("script-src").some((s) => s === "https://accounts.google.com" || s.endsWith("google.com/")));
  });

  it("never lets the browser talk to Gemini directly (the key stays in the user's script)", () => {
    assert.ok(!csp.includes("generativelanguage"));
  });

  it("allows the hosts the app fetches from", () => {
    const connect = directive("connect-src");
    for (const url of [EXERCISE_DB_URL, "https://script.google.com/macros/s/x/exec"]) {
      assert.ok(connect.includes(new URL(url).origin), `connect-src is missing ${new URL(url).origin}`);
    }
    // Yoga was dropped on 21 Dec 2026: its API and picture host are no longer allowed.
    assert.ok(!csp.includes("onrender.com") && !csp.includes("cloudinary"));
  });
});

describe("sign-in storage", () => {
  it("keeps the session for this tab only, never in long-term storage", () => {
    setScriptUrl("https://script.google.com/macros/s/x/exec");
    setSession("body.sig");
    assert.equal(storage.session.getItem("ironpulse_session"), "body.sig");
    const local = JSON.stringify(Object.fromEntries((storage.local as unknown as { m: Map<string, string> }).m));
    assert.ok(!local.includes("body.sig"), "session must not be in localStorage");
    setSession(null);
    assert.equal(storage.session.getItem("ironpulse_session"), null);
  });
});

describe("text from outside", () => {
  it("shows AI replies as text, never as HTML", () => {
    const html = renderToStaticMarkup(React.createElement(RichText, {
      text: `Hi <img src=x onerror=alert(1)>\n\n- **<script>alert(1)</script>**\n- [link](javascript:alert(1))`,
    }));
    assert.ok(!/<img|<script|href=/i.test(html), html);
    assert.ok(html.includes("&lt;img"));
  });

  it("stops exported CSV cells from running as spreadsheet formulas, and imports them back unchanged", () => {
    for (const bad of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)"]) assert.equal(csvSafe(bad)[0], "'");
    assert.equal(csvSafe("Barbell Squat"), "Barbell Squat");
    const p = createBlankProfile("T", 30, ["Strength"]);
    p.workoutHistory = [{
      id: "w1", date: "2026-03-02T00:00:00.000Z", dayName: "=cmd|' /C calc'!A0", weekNumber: 1, durationMinutes: 40, totalVolume: 0,
      exercises: [{ uid: "e1", exerciseId: "x", exerciseName: "=IMPORTXML(\"http://x\",\"//a\")", block: "Compound", primaryMuscles: ["chest"], equipment: null, restSeconds: 90, transitionRestSeconds: 60,
        sets: [{ id: "s1", weight: 50, reps: 5, completed: true }] }],
    }];
    const csv = exportProfileToCSV(p);
    for (const line of csv.split("\n").slice(1)) {
      for (const cell of line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)) assert.ok(!/^"?[=+@]/.test(cell), `unsafe cell: ${cell}`);
    }
    const back = parseCSVToWorkouts(csv, new Map());
    assert.equal(back[0].dayName, "=cmd|' /C calc'!A0");
    assert.equal(back[0].exercises[0].exerciseName, "=IMPORTXML(\"http://x\",\"//a\")");
  });
});

describe("secrets", () => {
  it("has no API keys or private keys in tracked files", () => {
    const files = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => f && !/\.(png|jpe?g|gif|webp|ico|woff2?|xlsx)$/i.test(f));
    const hits: string[] = [];
    for (const f of files) {
      let text = "";
      try { text = read(f); } catch { continue; }
      if (/AIza[0-9A-Za-z_\-]{35}/.test(text) || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text) || /\bsk-[A-Za-z0-9]{20,}/.test(text)) hits.push(f);
    }
    assert.deepEqual(hits, []);
  });

  it("keeps .env out of git", () => {
    execFileSync("git", ["check-ignore", "-q", ".env"], { cwd: ROOT }); // throws if not ignored
  });
});
