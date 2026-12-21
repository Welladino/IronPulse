/* The page-scroll lock shared by pop-ups and bottom sheets (src/components/ui/scrollLock.ts). */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const style: { overflow: string } = { overflow: "" };
(globalThis as unknown as { document: unknown }).document = { body: { style } };
const { lockScroll, scrollLockHolders } = await import("../../../src/components/ui/scrollLock");

describe("scroll lock", () => {
  it("locks while anything holds it and unlocks when the last lets go, in any order", () => {
    const a = lockScroll();
    const b = lockScroll();
    assert.equal(style.overflow, "hidden");
    a(); // the first one closes first: the second still holds the lock
    assert.equal(style.overflow, "hidden");
    b();
    assert.equal(style.overflow, "");
    assert.equal(scrollLockHolders(), 0);
  });

  it("survives re-locking on every render, the case that used to leave the page stuck", () => {
    let a = lockScroll();
    let b = lockScroll();
    for (let tick = 0; tick < 5; tick++) { a(); b(); a = lockScroll(); b = lockScroll(); }
    b();
    a();
    assert.equal(style.overflow, "");
  });

  it("ignores a second release", () => {
    const a = lockScroll();
    const b = lockScroll();
    a();
    a();
    assert.equal(style.overflow, "hidden", "b still holds it");
    b();
    assert.equal(style.overflow, "");
  });
});
