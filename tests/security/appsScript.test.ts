/* Security tests for apps-script/Code.gs: the only thing standing between the internet and a user's sheet and
 * Gemini key, since the script is deployed to "Anyone". Runs offline (tests/helpers/appsScript.ts). */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadScript } from "../helpers/appsScript";

const APP = "https://ironpulse.ironpulse-b51.workers.dev";
const PROTECTED = ["whoami", "pull", "push", "ai"];

describe("requests need a valid session", () => {
  it("ping works without one and only says whether a key is set", () => {
    const s = loadScript();
    const r = s.post({ action: "ping" });
    assert.equal(r.ok, true);
    assert.equal(r.hasKey, true);
    assert.ok(!JSON.stringify(r).includes("test-key"), "ping must never return the key");
  });

  for (const action of PROTECTED) {
    it(`refuses "${action}" with no session`, () => {
      assert.equal(loadScript().post({ action }).error, "not-signed-in");
    });
  }

  it("refuses a made-up session", () => {
    const s = loadScript();
    for (const session of ["abc.def", "x", "", "a.b.c", "eyJ2IjoxfQ.forged-signature"]) {
      assert.equal(s.post({ action: "pull", session }).error, "not-signed-in", session);
    }
  });

  it("refuses a session signed by another sheet's script", () => {
    const other = loadScript();
    const mine = loadScript();
    assert.equal(mine.post({ action: "whoami", session: other.session() }).error, "not-signed-in");
  });

  it("refuses a session whose expiry was edited", () => {
    const s = loadScript();
    const [body, sig] = s.session().split(".");
    const claims = JSON.parse(Buffer.from(body, "base64url").toString());
    claims.exp += 365 * 24 * 3600 * 1000;
    const forged = Buffer.from(JSON.stringify(claims)).toString("base64url") + "." + sig;
    assert.equal(s.post({ action: "whoami", session: forged }).error, "not-signed-in");
  });

  it("refuses an expired session", () => {
    const s = loadScript();
    const token = s.session();
    assert.equal(s.post({ action: "whoami", session: token }).ok, true);
    s.advanceClock(13 * 3600 * 1000);
    assert.equal(s.post({ action: "whoami", session: token }).error, "not-signed-in");
  });

  it("refuses an oversized session without checking it", () => {
    assert.equal(loadScript().post({ action: "pull", session: "a".repeat(600) + ".b" }).error, "not-signed-in");
  });

  it("accepts its own fresh session", () => {
    const s = loadScript();
    assert.equal(s.post({ action: "whoami", session: s.session() }).ok, true);
  });

  it("handles bad bodies and unknown actions without crashing", () => {
    const s = loadScript();
    assert.equal(s.post("{not json").error, "bad-request");
    assert.equal(s.post("null").error, "bad-request");
    assert.equal(s.post({ action: "deleteEverything", session: s.session() }).error, "unknown-action");
  });

  it("keeps the session secret out of script properties' reach of the app", () => {
    const s = loadScript();
    s.session();
    const secret = s.props.SESSION_SECRET;
    assert.ok(secret && secret.length >= 64, "secret is long and random");
    const all = JSON.stringify([s.post({ action: "ping" }), s.post({ action: "whoami", session: s.session() })]);
    assert.ok(!all.includes(secret), "no response contains the secret");
  });
});

describe("sign-in page", () => {
  it("only hands a session to the sheet's owner", () => {
    const s = loadScript({ owner: false });
    const html = s.signIn(`${APP}/`);
    assert.ok(!html.includes("ip_session"), "no session for a non-owner");
    assert.match(html, /Sign in with the account that owns this sheet/);
  });

  it("says which account Google saw, but never the owner's", () => {
    const s = loadScript({ viewer: "colleague@example.com" });
    const html = s.signIn(`${APP}/`);
    assert.ok(!html.includes("ip_session"));
    assert.match(html, /isn&#39;t your IronPulse sheet/);
    assert.ok(html.includes("colleague@example.com"));
    assert.ok(!html.includes("owner@example.com"), "the owner's address stays private");
  });

  it("escapes the viewer's address", () => {
    const html = loadScript({ viewer: "<b>x</b>@example.com" }).signIn(`${APP}/`);
    assert.ok(!html.includes("<b>x</b>@"));
  });

  it("links back to the app only when the return address is allowed", () => {
    assert.ok(loadScript({ owner: false }).signIn(`${APP}/`).includes(`href="${APP}/"`));
    assert.ok(!loadScript({ owner: false }).signIn("https://evil.example/").includes("evil.example"));
  });

  it("remembers the owner on the first sign-in", () => {
    const s = loadScript();
    assert.ok(s.signIn(`${APP}/`).includes("ip_session"));
    assert.equal(s.props.OWNER_EMAIL, "owner@example.com");
  });

  it("refuses everyone else if the deployment is changed to run as the visitor", () => {
    // "Execute as: User accessing the web app": Google reports the visitor as both users.
    const s = loadScript({ props: { OWNER_EMAIL: "owner@example.com" }, viewer: "stranger@example.com", runAs: "stranger@example.com" });
    const html = s.signIn(`${APP}/`);
    assert.ok(!html.includes("ip_session"));
    assert.match(html, /set up for another account/);
    assert.ok(!html.includes("owner@example.com"));
  });

  it("still lets the pinned owner in, whatever the address's case", () => {
    const s = loadScript({ props: { OWNER_EMAIL: "Owner@Example.com" } });
    assert.ok(s.signIn(`${APP}/`).includes("ip_session"));
  });

  it("setup pins the account that runs it", () => {
    const s = loadScript();
    try { s.fn("setup")(); } catch { /* no sheet in tests */ }
    assert.equal(s.props.OWNER_EMAIL, "owner@example.com");
  });

  it("only sends the session to the IronPulse app's address", () => {
    const s = loadScript();
    for (const ret of [
      "https://evil.example/",
      `${APP}.evil.example/`, // looks like the app, is another site
      `${APP}@evil.example/`,
      `http://ironpulse.ironpulse-b51.workers.dev/`,
      "javascript:alert(1)//https://ironpulse.ironpulse-b51.workers.dev/",
      "",
    ]) {
      assert.ok(!s.signIn(ret).includes("ip_session"), `no session for ${ret}`);
    }
  });

  it("sends a working session to the app, in the URL fragment", () => {
    const s = loadScript();
    const html = s.signIn(`${APP}/?x=1`);
    const m = /href="([^"]+)"/.exec(html);
    assert.ok(m, "has a continue link");
    const url = new URL(m![1].replace(/&amp;/g, "&"));
    assert.equal(url.origin, APP);
    const token = decodeURIComponent(url.hash.replace("#ip_session=", ""));
    assert.equal(s.post({ action: "whoami", session: token }).ok, true);
  });

  it("allows extra addresses only when the owner adds them", () => {
    const s = loadScript({ props: { ALLOWED_ORIGIN: "http://localhost:3000" } });
    assert.ok(s.signIn("http://localhost:3000/").includes("ip_session"));
    assert.ok(!loadScript().signIn("http://localhost:3000/").includes("ip_session"));
  });

  it("escapes the sheet name in the page", () => {
    const s = loadScript({ sheetName: `<img src=x onerror=alert(1)>` });
    const html = s.signIn(`${APP}/`);
    assert.ok(!html.includes("<img src=x"), "sheet name is escaped");
    assert.ok(html.includes("&lt;img"));
  });
});

describe("AI requests", () => {
  const ai = (s: ReturnType<typeof loadScript>, request: unknown) => s.post({ action: "ai", session: s.session(), request });

  it("sends the key in a header to Google only, never in the URL", () => {
    const s = loadScript();
    ai(s, { contents: "hi" });
    const f = s.state.fetched[0];
    assert.match(f.url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.ok(!f.url.includes("test-key"));
    assert.equal(f.headers["x-goog-api-key"], "test-key-AIzaFAKE");
  });

  it("never returns the key in an error", () => {
    const s = loadScript();
    s.state.gemini = () => ({ status: 400, body: { error: { message: "API key test-key-AIzaFAKE not valid" } } });
    const r = ai(s, { contents: "hi" });
    assert.equal(r.error, "bad-key");
    assert.ok(!JSON.stringify(r).includes("test-key"));
  });

  it("ignores a model name that could change the address", () => {
    const s = loadScript({ props: { GEMINI_MODEL: "../../v1/files?x=" } });
    ai(s, { contents: "hi" });
    assert.ok(!s.state.fetched[0].url.includes(".."));
  });

  it("refuses oversized requests without calling Gemini", () => {
    const s = loadScript();
    assert.equal(ai(s, { contents: "x".repeat(500_000) }).error, "too-large");
    assert.equal(s.state.fetched.length, 0);
  });

  it("only passes on text, user and model turns, and the last 30 messages", () => {
    const s = loadScript();
    const contents = Array.from({ length: 40 }, (_, i) => ({ role: i === 0 ? "system" : "user", parts: [{ text: `m${i}`, inlineData: { data: "x" } }] }));
    ai(s, { contents, system: "s".repeat(30_000) });
    const sent = JSON.parse(s.state.fetched[0].payload);
    assert.equal(sent.contents.length, 30);
    assert.ok(sent.contents.every((c: { role: string; parts: object[] }) => ["user", "model"].includes(c.role) && Object.keys(c.parts[0]).join() === "text"));
    assert.equal(sent.systemInstruction.parts[0].text.length, 20_000);
  });

  it("is rate-limited per hour", () => {
    const s = loadScript({ props: { AI_PER_HOUR: "2" } });
    assert.equal(ai(s, { contents: "1" }).ok, true);
    assert.equal(ai(s, { contents: "2" }).ok, true);
    assert.equal(ai(s, { contents: "3" }).error, "rate-limited");
    assert.equal(s.state.fetched.length, 2);
  });

  it("says when an answer was cut off instead of passing on half of it", () => {
    const s = loadScript();
    s.state.gemini = () => ({ status: 200, body: { candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: '{"phases":[' }] } }] } });
    assert.equal(ai(s, { contents: "hi" }).error, "ai-cut-off");
  });

  it("explains a missing key", () => {
    const s = loadScript({ props: { GEMINI_API_KEY: "" } });
    assert.equal(ai(s, { contents: "hi" }).error, "no-key");
  });
});

describe("AI requests through OpenRouter", () => {
  const OR_KEY = "sk-or-v1-FAKEKEY";
  const orScript = (props: Record<string, string> = {}) => {
    const s = loadScript({ props: { GEMINI_API_KEY: "", OPENROUTER_API_KEY: OR_KEY, ...props } });
    s.state.gemini = () => ({ status: 200, body: { choices: [{ finish_reason: "stop", message: { content: "ok" } }] } });
    return s;
  };
  const ai = (s: ReturnType<typeof loadScript>, request: unknown) => s.post({ action: "ai", session: s.session(), request });

  it("is used when its key is set, with the key in a header only", () => {
    const s = orScript();
    assert.equal(ai(s, { contents: "hi" }).text, "ok");
    const f = s.state.fetched[0];
    assert.equal(f.url, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(f.headers.Authorization, `Bearer ${OR_KEY}`);
    assert.ok(!f.url.includes(OR_KEY) && !f.payload.includes(OR_KEY));
    assert.equal(JSON.parse(f.payload).model, "google/gemini-3.8-flash");
  });

  it("ping says which AI and model, never the key", () => {
    const r = orScript({ OPENROUTER_MODEL: "anthropic/claude-sonnet-4.5" }).post({ action: "ping" });
    assert.equal(r.hasKey, true);
    assert.equal(r.ai, "openrouter");
    assert.equal(r.model, "anthropic/claude-sonnet-4.5");
    assert.ok(!JSON.stringify(r).includes(OR_KEY));
  });

  it("ignores a model name with odd characters", () => {
    const s = orScript({ OPENROUTER_MODEL: 'x", "evil": "1' });
    ai(s, { contents: "hi" });
    assert.equal(JSON.parse(s.state.fetched[0].payload).model, "google/gemini-3.8-flash");
  });

  it("sends only text turns and the system message, and the schema as JSON Schema", () => {
    const s = orScript();
    const contents = [{ role: "user", parts: [{ text: "a", inlineData: { data: "x" } }] }, { role: "model", parts: [{ text: "b" }] }];
    ai(s, { contents, system: "s".repeat(30_000), schema: { type: "OBJECT", properties: { days: { type: "ARRAY", items: { type: "STRING" } } }, required: ["days"] } });
    const sent = JSON.parse(s.state.fetched[0].payload);
    assert.deepEqual(sent.messages.map((m: { role: string }) => m.role), ["system", "user", "assistant"]);
    assert.equal(sent.messages[0].content.length, 20_000);
    assert.ok(sent.messages.every((m: object) => Object.keys(m).join() === "role,content"));
    assert.deepEqual(sent.response_format.json_schema.schema, { type: "object", required: ["days"], properties: { days: { type: "array", items: { type: "string" } } } });
    assert.equal(sent.provider.require_parameters, true);
  });

  it("never returns the key in an error, and names the common failures", () => {
    const s = orScript();
    const reply = (status: number, message = "nope") => { s.state.gemini = () => ({ status, body: { error: { code: status, message } } }); return ai(s, { contents: "hi" }); };
    const bad = reply(401, `Invalid key ${OR_KEY}`);
    assert.equal(bad.error, "bad-key");
    assert.ok(!JSON.stringify(bad).includes(OR_KEY));
    assert.equal(reply(402).error, "no-credits");
    assert.equal(reply(429).error, "quota");
    assert.equal(reply(503).error, "ai-busy");
    s.state.gemini = () => ({ status: 200, body: { error: { code: 502, message: "provider down" } } });
    assert.equal(ai(s, { contents: "hi" }).error, "ai-busy");
  });

  it("strips a code fence and refuses a cut-off answer", () => {
    const s = orScript();
    s.state.gemini = () => ({ status: 200, body: { choices: [{ finish_reason: "stop", message: { content: '```json\n{"a":1}\n```' } }] } });
    assert.equal(ai(s, { contents: "hi" }).text, '{"a":1}');
    s.state.gemini = () => ({ status: 200, body: { choices: [{ finish_reason: "length", message: { content: '{"phases":[' } }] } });
    assert.equal(ai(s, { contents: "hi" }).error, "ai-cut-off");
  });
});

describe("Choosing the AI provider (Settings → AI provider)", () => {
  const OR_KEY = "sk-or-v1-FAKEKEY";
  const GEM_KEY = "gem-FAKEKEY";
  const both = (props: Record<string, string> = {}) => {
    const s = loadScript({ props: { GEMINI_API_KEY: GEM_KEY, OPENROUTER_API_KEY: OR_KEY, ...props } });
    s.state.gemini = (url?: string) => (url?.includes("openrouter")
      ? { status: 200, body: { choices: [{ finish_reason: "stop", message: { content: "or" } }] } }
      : { status: 200, body: { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "gem" }] } }] } });
    return s;
  };
  const ai = (s: ReturnType<typeof loadScript>, request: unknown) => s.post({ action: "ai", session: s.session(), request });

  it("uses the chosen provider when its key is set", () => {
    const s = both();
    assert.equal(ai(s, { contents: "hi" }).text, "or", "OpenRouter by default when both keys are set");
    assert.equal(ai(s, { contents: "hi", provider: "gemini" }).text, "gem");
    assert.equal(ai(s, { contents: "hi", provider: "openrouter" }).text, "or");
  });

  it("falls back when the chosen provider has no key, or the choice is unknown", () => {
    const s = both({ GEMINI_API_KEY: "" });
    assert.equal(ai(s, { contents: "hi", provider: "gemini" }).text, "or");
    assert.equal(ai(both(), { contents: "hi", provider: "evil" }).text, "or");
  });

  it("ping lists both providers and their models, never a key", () => {
    const r = both({ GEMINI_API_KEY: "" }).post({ action: "ping" });
    assert.equal(r.version, 5);
    assert.deepEqual(Object.keys(r.providers).sort(), ["gemini", "openrouter"]);
    assert.equal(r.providers.gemini.hasKey, false);
    assert.equal(r.providers.openrouter.hasKey, true);
    assert.ok(!JSON.stringify(r).includes(OR_KEY) && !JSON.stringify(r).includes(GEM_KEY));
  });
});
