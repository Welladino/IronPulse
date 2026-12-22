/* Sign in with Google (googleSignIn_ in apps-script/Code.gs): the script only gives a session for Google's note when
 * Google vouches for it, it was made for IronPulse, the email is verified, and the account owns the sheet. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadScript } from "../helpers/appsScript";

const CLIENT = "1015530083915-ir4isksu5osricbodf7fqk55kemm5hsr.apps.googleusercontent.com";
const TOKEN = `${"a".repeat(40)}.${"b".repeat(80)}.${"c".repeat(40)}`;
const info = (over: Record<string, unknown> = {}) => ({ nonce: "",
  aud: CLIENT, iss: "https://accounts.google.com", email: "owner@example.com", email_verified: "true",
  exp: String(Math.floor(Date.now() / 1000) + 600), ...over,
});

/** A script whose Google answers `reply`; by default the note carries a fresh code from that script. */
function withGoogle(reply: { status: number; body: Record<string, unknown> | unknown }, opts: Parameters<typeof loadScript>[0] = {}, withCode = true) {
  const s = loadScript(opts);
  const code = withCode ? s.post({ action: "signin-nonce" }).nonce : "";
  const body = reply.body as Record<string, unknown>;
  if (withCode && body && typeof body === "object" && body.nonce === "") body.nonce = code;
  s.state.gemini = () => reply;
  return Object.assign(s, { code });
}

describe("Google sign-in", () => {
  it("gives a working session to the sheet's owner", () => {
    const s = withGoogle({ status: 200, body: info() });
    const r = s.post({ action: "signin-google", idToken: TOKEN });
    assert.equal(r.ok, true);
    assert.equal(s.post({ action: "whoami", session: r.session }).ok, true);
    assert.match(s.state.fetched[0].url, /^https:\/\/oauth2\.googleapis\.com\/tokeninfo\?id_token=/);
    assert.equal(s.props.OWNER_EMAIL, "owner@example.com");
  });

  it("matches the owner's email whatever its case", () => {
    const s = withGoogle({ status: 200, body: info({ email: "Owner@Example.com" }) }, { props: { OWNER_EMAIL: "owner@example.com" } });
    assert.equal(s.post({ action: "signin-google", idToken: TOKEN }).ok, true);
  });

  it("refuses another Google account, even a real one", () => {
    const s = withGoogle({ status: 200, body: info({ email: "stranger@example.com" }) });
    const r = s.post({ action: "signin-google", idToken: TOKEN });
    assert.equal(r.ok, false);
    assert.equal(r.error, "not-owner");
    assert.equal(r.session, undefined);
  });

  it("refuses the pinned owner check being bypassed by the account the script runs as", () => {
    const s = withGoogle({ status: 200, body: info({ email: "deployer@example.com" }) }, { props: { OWNER_EMAIL: "owner@example.com" }, runAs: "deployer@example.com" });
    assert.equal(s.post({ action: "signin-google", idToken: TOKEN }).error, "not-owner");
  });

  it("refuses a note made for another app", () => {
    const s = withGoogle({ status: 200, body: info({ aud: "other-app.apps.googleusercontent.com" }) });
    assert.equal(s.post({ action: "signin-google", idToken: TOKEN }).error, "bad-google-signin");
  });

  it("refuses notes Google doesn't vouch for, expired ones, other issuers and unverified emails", () => {
    for (const [reply, why] of [
      [{ status: 400, body: { error: "invalid_token" } }, "invalid"],
      [{ status: 200, body: info({ exp: String(Math.floor(Date.now() / 1000) - 5) }) }, "expired"],
      [{ status: 200, body: info({ iss: "https://evil.example.com" }) }, "issuer"],
      [{ status: 200, body: info({ email_verified: "false" }) }, "unverified"],
    ] as const) {
      const r = withGoogle(reply).post({ action: "signin-google", idToken: TOKEN });
      assert.equal(r.ok, false, why);
      assert.equal(r.session, undefined, why);
    }
  });

  it("doesn't ask Google about things that aren't a sign-in note", () => {
    for (const idToken of [undefined, 42, "short", "not a token at all but long enough to pass the length check ".repeat(3), "x".repeat(5000)]) {
      const s = withGoogle({ status: 200, body: info() });
      assert.equal(s.post({ action: "signin-google", idToken }).ok, false);
      assert.equal(s.state.fetched.length, 0);
    }
  });

  it("refuses a note without a code from this script, or a code used before", () => {
    const none = withGoogle({ status: 200, body: info() }, {}, false);
    assert.equal(none.post({ action: "signin-google", idToken: TOKEN }).error, "bad-google-signin");

    // A note made for someone else's script carries that script's code.
    const other = loadScript().post({ action: "signin-nonce" }).nonce;
    const s = withGoogle({ status: 200, body: info({ nonce: other }) });
    assert.equal(s.post({ action: "signin-google", idToken: TOKEN }).error, "bad-google-signin");

    const once = withGoogle({ status: 200, body: info() });
    assert.equal(once.post({ action: "signin-google", idToken: TOKEN }).ok, true);
    assert.equal(once.post({ action: "signin-google", idToken: TOKEN }).error, "bad-google-signin");
  });

  it("accepts the site's code joined to this script's", () => {
    const s = withGoogle({ status: 200, body: info() });
    (s.state as { gemini: () => unknown }).gemini = () => ({ status: 200, body: info({ nonce: `123-abc-def.${s.code}` }) });
    assert.equal(s.post({ action: "signin-google", idToken: TOKEN }).ok, true);
  });

  it("is rate limited", () => {
    const s = withGoogle({ status: 400, body: {} });
    let last;
    for (let i = 0; i < 31; i++) last = s.post({ action: "signin-google", idToken: TOKEN });
    assert.equal(last.error, "rate-limited");
  });
});
