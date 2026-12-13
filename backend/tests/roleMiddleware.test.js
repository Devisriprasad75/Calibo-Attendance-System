const test = require("node:test");
const assert = require("node:assert/strict");
const roleMiddleware = require("../middleware/roleMiddleware");

test("role middleware allows an authorized role", () => {
    const middleware = roleMiddleware("admin", "trainer");
    let nextCalled = false;
    middleware(
        { user: { role: "trainer" } },
        { status: () => ({ json: () => {} }) },
        () => { nextCalled = true; }
    );
    assert.equal(nextCalled, true);
});

test("role middleware rejects an unauthorized role", () => {
    const middleware = roleMiddleware("admin");
    let statusCode = null;
    middleware(
        { user: { role: "learner" } },
        { status: (code) => { statusCode = code; return { json: () => {} }; } },
        () => {}
    );
    assert.equal(statusCode, 403);
});
