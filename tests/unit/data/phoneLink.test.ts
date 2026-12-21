import { test } from "node:test";
import assert from "node:assert/strict";

// A minimal browser: the page's address, and history.replaceState to clear the hash.
const SITE = "https://ironpulse.example.dev";
const loc = { origin: SITE, pathname: "/", search: "", hash: "" };
(globalThis as unknown as { window: unknown }).window = { location: loc };
(globalThis as unknown as { history: unknown }).history = { replaceState: () => { loc.hash = ""; } };

const { phoneLink, readScriptFromUrl, clearScriptFromUrl } = await import("../../../src/data/bridge");
const SCRIPT = "https://script.google.com/macros/s/AKfycbxAbc123_-xyz/exec";

test("the phone link is this site with the script's address after #", () => {
  const link = phoneLink(SCRIPT);
  assert.ok(link.startsWith(`${SITE}/#ip_script=`));
  assert.ok(!link.includes("?"), "nothing in the query string, which would reach the server");
  loc.hash = new URL(link).hash;
  assert.equal(readScriptFromUrl(), SCRIPT);
  assert.notEqual(loc.hash, "", "kept until confirmed, so the iPhone's Open in Safari passes it on");
  clearScriptFromUrl();
  assert.equal(loc.hash, "", "cleared once used or turned down");
});

test("a link to anything but a Google Apps Script web app is ignored", () => {
  for (const bad of ["https://evil.example/macros/s/AKfy/exec", "http://script.google.com/macros/s/AKfy/exec", "javascript:alert(1)", "%E0%A4%A"]) {
    loc.hash = `#ip_script=${bad.startsWith("%") ? bad : encodeURIComponent(bad)}`;
    assert.equal(readScriptFromUrl(), null, bad);
  }
});

test("no link, nothing taken", () => {
  loc.hash = "#ip_session=abc";
  assert.equal(readScriptFromUrl(), null);
  clearScriptFromUrl();
  assert.equal(loc.hash, "#ip_session=abc", "a session hash is left for takeSessionFromUrl");
});
