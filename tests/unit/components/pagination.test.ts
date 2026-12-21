import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { paginate } from "../../../src/components/ui/Pagination/usePagination";

describe("pagination", () => {
  const list = Object.freeze([6, 5, 4, 3, 2, 1]);
  it("preserves source order and reports the last partial range", () => {
    assert.deepEqual(paginate(list, 2, 5), { items: [1], page: 2, pages: 2, start: 6, end: 6 });
  });
  it("returns to the preceding page after deleting the last row", () => {
    assert.deepEqual(paginate(list.slice(0, 5), 2, 5), { items: [6, 5, 4, 3, 2], page: 1, pages: 1, start: 1, end: 5 });
  });
  it("handles empty lists and lower bounds", () => {
    assert.deepEqual(paginate([], 3, 5), { items: [], page: 1, pages: 0, start: 0, end: 0 });
    assert.equal(paginate(list, 0, 2).page, 1);
  });
  it("rejects invalid page sizes", () => {
    assert.throws(() => paginate(list, 1, 0), RangeError);
  });
});
