const test = require("node:test");
const assert = require("node:assert/strict");
const dateUtils = require("../utils/dateUtils");

test("isValidDate accepts valid ISO dates", () => {
    assert.equal(dateUtils.isValidDate("2026-12-12"), true);
});

test("isValidDate rejects invalid dates", () => {
    assert.equal(dateUtils.isValidDate("2026-02-30"), false);
    assert.equal(dateUtils.isValidDate("12-12-2026"), false);
});

test("daysBetweenDates calculates elapsed calendar days", () => {
    assert.equal(dateUtils.daysBetweenDates("2026-12-10", "2026-12-12"), 2);
});
