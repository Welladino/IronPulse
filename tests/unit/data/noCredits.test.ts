/* The credits message keeps OpenRouter's own reason, so a refusal with money left (a key limit, or a long answer
 * the balance can't cover) can be told apart from an empty balance. */
import "../../helpers/browser";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { noCredits } from "../../../src/data/bridge";

describe("no-credits message", () => {
  it("adds what OpenRouter said", () => {
    const m = noCredits("This request requires more credits, or fewer max_tokens.");
    assert.match(m, /credit limit at openrouter\.ai/);
    assert.match(m, /OpenRouter said: "This request requires more credits, or fewer max_tokens\."/);
  });
  it("stays plain when there's nothing useful to add", () => {
    assert.ok(!noCredits().includes("said"));
    assert.ok(!noCredits("OpenRouter returned 402").includes("said"));
  });
});
