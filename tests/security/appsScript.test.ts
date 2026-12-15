/* Security tests for apps-script/Code.gs: the only thing standing between the internet and a user's sheet and
 * Gemini key, since the script is deployed to "Anyone". Runs offline (tests/helpers/appsScript.ts). */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadScript } from "../helpers/appsScript";

const APP = "https://welladino-ironpulse.netlify.app";
const PROTECTED = ["whoami", "pull", "push", "ai", "setkey"];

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
    assert.match(html, /isn&#39;t your IronPulse sheet/);
  });

  it("only sends the session to the IronPulse app's address", () => {
    const s = loadScript();
    for (const ret of [
      "https://evil.example/",
      `${APP}.evil.example/`, // looks like the app, is another site
      `${APP}@evil.example/`,
      `http://welladino-ironpulse.netlify.app/`,
      "javascript:alert(1)//https://welladino-ironpulse.netlify.app/",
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

describe("saving a Gemini key from the app", () => {
  const NEW_KEY = "AIzaNEWkey_0123456789abcdefghijklmnopq";
  const setkey = (s: ReturnType<typeof loadScript>, key: unknown) => s.post({ action: "setkey", session: s.session(), key });

  it("needs a session, so nobody else can swap the owner's key", () => {
    const s = loadScript();
    assert.equal(s.post({ action: "setkey", key: NEW_KEY }).error, "not-signed-in");
    assert.equal(s.props.GEMINI_API_KEY, "test-key-AIzaFAKE");
    assert.equal(s.state.fetched.length, 0);
  });

  it("checks the key with Google, in a header, then saves it without sending it back", () => {
    const s = loadScript({ props: { GEMINI_API_KEY: "" } });
    s.state.gemini = () => ({ status: 200, body: { models: [] } });
    const r = setkey(s, `  ${NEW_KEY}\n`);
    assert.deepEqual(r, { ok: true, hasKey: true });
    assert.equal(s.props.GEMINI_API_KEY, NEW_KEY, "saved, trimmed");
    const f = s.state.fetched[0];
    assert.match(f.url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.ok(!f.url.includes(NEW_KEY), "key not in the URL");
    assert.equal(f.headers["x-goog-api-key"], NEW_KEY);
    assert.equal(s.post({ action: "ping" }).hasKey, true);
  });

  it("keeps the old key when Google refuses the new one", () => {
    const s = loadScript();
    s.state.gemini = () => ({ status: 400, body: { error: { message: `API key ${NEW_KEY} not valid` } } });
    const r = setkey(s, NEW_KEY);
    assert.equal(r.error, "bad-key");
    assert.ok(!JSON.stringify(r).includes(NEW_KEY), "the key is not echoed back");
    assert.equal(s.props.GEMINI_API_KEY, "test-key-AIzaFAKE");
  });

  it("keeps the old key when Google can't be reached", () => {
    const s = loadScript();
    s.state.gemini = () => ({ status: 503, body: {} });
    assert.equal(setkey(s, NEW_KEY).error, "ai-error");
    assert.equal(s.props.GEMINI_API_KEY, "test-key-AIzaFAKE");
  });

  it("refuses anything that isn't key-shaped without calling Google", () => {
    const s = loadScript();
    for (const key of ["", "short", "a".repeat(101), "AIza key with spaces 0123456789", "AIza/../../v1/files?x=0123456789", 12345, null, { k: 1 }]) {
      assert.equal(setkey(s, key).error, "bad-key-format", String(key));
    }
    assert.equal(s.state.fetched.length, 0);
    assert.equal(s.props.GEMINI_API_KEY, "test-key-AIzaFAKE");
  });

  it("is rate-limited per hour", () => {
    const s = loadScript();
    s.state.gemini = () => ({ status: 400, body: {} });
    for (let i = 0; i < 10; i++) assert.equal(setkey(s, NEW_KEY).error, "bad-key");
    assert.equal(setkey(s, NEW_KEY).error, "rate-limited");
    assert.equal(s.state.fetched.length, 10);
  });
});

describe("one-time sign-in codes", () => {
  const codeIn = (html: string) => {
    const m = /letter-spacing:\.12em">([A-Z0-9]{4})-([A-Z0-9]{4})</.exec(html);
    assert.ok(m, "the page shows a code");
    return m![1] + m![2];
  };

  it("the owner's sign-in page shows a code that swaps for a working session", () => {
    const s = loadScript();
    const code = codeIn(s.signIn(`${APP}/`));
    const r = s.post({ action: "redeem", code: `${code.slice(0, 4).toLowerCase()}-${code.slice(4)}` });
    assert.equal(r.ok, true);
    assert.equal(s.post({ action: "whoami", session: r.session }).ok, true);
  });

  it("no code for a non-owner or an unknown site", () => {
    assert.ok(!/letter-spacing:\.12em/.test(loadScript({ owner: false }).signIn(`${APP}/`)));
    assert.ok(!/letter-spacing:\.12em/.test(loadScript().signIn("https://evil.example/")));
  });

  it("a code works only once", () => {
    const s = loadScript();
    const code = codeIn(s.signIn(`${APP}/`));
    assert.equal(s.post({ action: "redeem", code }).ok, true);
    const again = s.post({ action: "redeem", code });
    assert.equal(again.ok, false);
    assert.equal(again.error, "bad-code");
    assert.equal(again.session, undefined);
  });

  it("a code runs out after 5 minutes", () => {
    const s = loadScript();
    const code = codeIn(s.signIn(`${APP}/`));
    s.advanceClock(5 * 60 * 1000 + 1000);
    assert.equal(s.post({ action: "redeem", code }).error, "bad-code");
  });

  it("made-up and odd-shaped codes get nothing", () => {
    const s = loadScript();
    codeIn(s.signIn(`${APP}/`));
    for (const code of ["AAAAAAAA", "", "short", "ABCDEFGHJKLM", 12345678, null, { $ne: 1 }, "IIII0000"]) {
      const r = s.post({ action: "redeem", code });
      assert.equal(r.ok, false, `refused: ${JSON.stringify(code)}`);
      assert.equal(r.session, undefined);
    }
  });

  it("is rate-limited at 10 tries an hour, right codes included", () => {
    const s = loadScript();
    for (let i = 0; i < 10; i++) s.post({ action: "redeem", code: "AAAAAAAA" });
    const code = codeIn(s.signIn(`${APP}/`));
    const r = s.post({ action: "redeem", code });
    assert.equal(r.error, "rate-limited");
    assert.equal(r.session, undefined);
  });

  it("codes from one sheet don't work on another", () => {
    const a = loadScript();
    const b = loadScript();
    const code = codeIn(a.signIn(`${APP}/`));
    assert.equal(b.post({ action: "redeem", code }).error, "bad-code");
  });
});
