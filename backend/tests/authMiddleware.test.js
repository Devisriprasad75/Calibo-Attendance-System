const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { createAuthMiddleware } = require("../middleware/authMiddleware");

const createMockRes = () => {
    const res = { statusCode: 200, body: null };
    res.status = (code) => {
        res.statusCode = code;
        return {
            json: (payload) => {
                res.body = payload;
                return res;
            }
        };
    };
    return res;
};

test("authMiddleware rejects missing Bearer token with 401", async () => {
    const middleware = createAuthMiddleware({ execute: async () => [[]] });
    const res = createMockRes();
    let nextCalled = false;
    await middleware({ headers: {} }, res, () => { nextCalled = true; });
    assert.equal(res.statusCode, 401);
    assert.equal(nextCalled, false);
});

test("authMiddleware rejects deactivated users with 403", async () => {
    process.env.JWT_SECRET = "test-secret";
    const token = jwt.sign({ user_id: 7, role: "trainer" }, process.env.JWT_SECRET);
    const middleware = createAuthMiddleware({
        execute: async () => [[{ user_id: 7, role: "trainer", is_active: 0 }]]
    });
    const res = createMockRes();
    let nextCalled = false;
    await middleware({ headers: { authorization: `Bearer ${token}` } }, res, () => { nextCalled = true; });
    assert.equal(res.statusCode, 403);
    assert.equal(nextCalled, false);
});

test("authMiddleware attaches authoritative user and calls next for active users", async () => {
    process.env.JWT_SECRET = "test-secret";
    const token = jwt.sign({ user_id: 5, role: "learner" }, process.env.JWT_SECRET);
    const middleware = createAuthMiddleware({
        execute: async () => [[{ user_id: 5, role: "learner", is_active: 1 }]]
    });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = createMockRes();
    let nextCalled = false;
    await middleware(req, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.user.user_id, 5);
    assert.equal(req.user.role, "learner");
});
