/* The site's sheet lookup for Sign in with Google (worker/signin.ts): only a genuine IronPulse Google note carrying a
 * fresh code from this site can read, save or delete a link, only its own account's, and nothing but a script address
 * is kept, under a keyed hash of the account id. */
import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "../../worker/index";
import { checkCode, makeCode } from "../../worker/signin";
import { GOOGLE_CLIENT_ID } from "../../src/data/googleClient";

const SITE = "https://ironpulse.example.dev";
const SECRET = "s".repeat(40);
const SCRIPT = "https://script.google.com/macros/s/AKfyc_abc-123/exec";
const TOKEN = (n: number) => `${"a".repeat(40)}.${String(n).padStart(80, "b")}.${"c".repeat(40)}`;

/** A fake D1 holding sheet_links rows. */
function fakeEnv(secret: string | undefined = SECRET) {
  const rows = new Map<string, { script: string; updated_at: string }>();
  const db = {
    exec: async () => ({}),
    prepare: (sql: string) => {
      let vals: unknown[] = [];
      const st = {
        bind: (...v: unknown[]) => { vals = v; return st; },
        run: async () => {
          if (sql.startsWith("INSERT")) rows.set(String(vals[0]), { script: String(vals[1]), updated_at: String(vals[2]) });
          if (sql.startsWith("DELETE")) rows.delete(String(vals[0]));
          return {};
        },
        first: async () => rows.get(String(vals[0])) ?? null,
      };
      return st;
    },
  };
  return { rows, env: { FEEDBACK: db, SIGNIN_SECRET: secret, ASSETS: { fetch: async () => new Response("file") } } };
}

/** Google's tokeninfo, faked: tokens map to the claims Google would return. */
const realFetch = globalThis.fetch;
const google = new Map<string, Record<string, unknown>>();
globalThis.fetch = (async (url: string) => {
  const t = decodeURIComponent(String(url).split("id_token=")[1] ?? "");
  const claims = google.get(t);
  return claims ? new Response(JSON.stringify(claims), { status: 200 }) : new Response("{}", { status: 400 });
}) as typeof fetch;
afterEach(() => google.clear());
process.on("exit", () => { globalThis.fetch = realFetch; });

const claims = (nonce: string, over: Record<string, unknown> = {}) => ({
  aud: GOOGLE_CLIENT_ID, iss: "https://accounts.google.com", sub: "1234567890", email: "me@example.com",
  exp: String(Math.floor(Date.now() / 1000) + 600), nonce, ...over,
});
const call = (env: unknown, path: string, body: unknown = {}, origin = SITE) =>
  worker.fetch(new Request(`${SITE}/api/signin/${path}`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) }), env as never);
async function code(env: unknown) { return (await (await call(env, "code")).json()).code as string; }

describe("site sheet lookup", () => {
  it("saves a script for the account, finds it again, and forgets it", async () => {
    const { env, rows } = fakeEnv();
    google.set(TOKEN(1), claims(`${await code(env)}.scriptcode`));
    assert.equal((await call(env, "save", { idToken: TOKEN(1), script: SCRIPT })).status, 204);
    google.set(TOKEN(2), claims(await code(env)));
    const found = await call(env, "find", { idToken: TOKEN(2) });
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), { script: SCRIPT });
    // Stored: a keyed hash of the account id and the address, never the email or the raw id.
    const [[key, row]] = [...rows];
    assert.ok(!key.includes("1234567890") && !JSON.stringify(row).includes("example.com"));
    assert.equal(row.script, SCRIPT);
    google.set(TOKEN(3), claims(await code(env)));
    assert.equal((await call(env, "forget", { idToken: TOKEN(3) })).status, 204);
    assert.equal(rows.size, 0);
  });

  it("answers no-sheet for an account with nothing saved, and keeps accounts apart", async () => {
    const { env } = fakeEnv();
    google.set(TOKEN(1), claims(await code(env)));
    await call(env, "save", { idToken: TOKEN(1), script: SCRIPT });
    google.set(TOKEN(2), claims(await code(env), { sub: "someone-else" }));
    const r = await call(env, "find", { idToken: TOKEN(2) });
    assert.equal(r.status, 404);
    assert.equal((await r.json()).error, "no-sheet");
  });

  it("refuses notes without a fresh code from this site (e.g. one sent to someone else's script)", async () => {
    const { env } = fakeEnv();
    const other = await makeCode("o".repeat(40));
    const old = await makeCode(SECRET, Date.now() - 20 * 60_000);
    for (const nonce of ["", "abc", "deadbeef".repeat(8), other, old, `x.${await code(env)}`]) {
      google.set(TOKEN(1), claims(nonce));
      assert.equal((await call(env, "find", { idToken: TOKEN(1) })).status, 401, nonce);
    }
  });

  it("refuses notes Google doesn't vouch for, made for another app, from another issuer or expired", async () => {
    const { env } = fakeEnv();
    const c = await code(env);
    for (const over of [{ aud: "other.apps.googleusercontent.com" }, { iss: "https://evil.example.com" }, { exp: String(Math.floor(Date.now() / 1000) - 5) }, { sub: "" }]) {
      google.set(TOKEN(1), claims(c, over));
      assert.equal((await call(env, "find", { idToken: TOKEN(1) })).status, 401, JSON.stringify(over));
    }
    assert.equal((await call(env, "find", { idToken: TOKEN(9) })).status, 401);
    assert.equal((await call(env, "find", { idToken: "short" })).status, 401);
  });

  it("only saves script addresses", async () => {
    const { env, rows } = fakeEnv();
    for (const script of ["https://evil.example.com/exec", "javascript:alert(1)", `${SCRIPT}?x=1`, "https://script.google.com.evil.com/macros/s/x/exec"]) {
      google.set(TOKEN(1), claims(await code(env)));
      assert.equal((await call(env, "save", { idToken: TOKEN(1), script })).status, 400, script);
    }
    assert.equal(rows.size, 0);
  });

  it("only answers the IronPulse page, by POST, and needs its secret", async () => {
    const { env } = fakeEnv();
    assert.equal((await call(env, "code", {}, "https://evil.example.com")).status, 403);
    const get = await worker.fetch(new Request(`${SITE}/api/signin/code`), env as never);
    assert.equal(get.status, 405);
    assert.equal((await call(fakeEnv("").env, "code")).status, 503);
    assert.equal((await call(fakeEnv("short").env, "code")).status, 503);
  });

  it("codes are signed and expire", async () => {
    const c = await makeCode(SECRET);
    assert.ok(!c.includes("."));
    assert.equal(await checkCode(SECRET, c), true);
    assert.equal(await checkCode(SECRET, `${c}.scriptpart`), true);
    assert.equal(await checkCode("x".repeat(40), c), false);
    assert.equal(await checkCode(SECRET, c, Date.now() + 16 * 60_000), false);
    assert.equal(await checkCode(SECRET, c.slice(0, -2) + "AA"), false);
  });
});
