const test = require("node:test");
const assert = require("node:assert/strict");
const db = require("../config/db");
const { securityHeaders, createRateLimiter } = require("../middleware/securityMiddleware");
const { isValidEmail } = require("../utils/validationUtils");
const { validateEnv } = require("../server");
const authController = require("../controllers/authController");

const createMockRes = () => {
    const res = { statusCode: 200, body: null, headers: {} };
    res.setHeader = (key, value) => { res.headers[key] = value; };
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

test("securityHeaders sets defensive HTTP headers", () => {
    const res = createMockRes();
    let nextCalled = false;
    securityHeaders({}, res, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(res.headers["X-Content-Type-Options"], "nosniff");
    assert.equal(res.headers["X-Frame-Options"], "DENY");
});

test("createRateLimiter blocks requests exceeding max threshold", () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
        const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
        const req = { ip: "127.0.0.1", headers: {} };

        let calls = 0;
        limiter(req, createMockRes(), () => { calls++; });
        limiter(req, createMockRes(), () => { calls++; });
        assert.equal(calls, 2);

        const blockedRes = createMockRes();
        limiter(req, blockedRes, () => { calls++; });
        assert.equal(calls, 2);
        assert.equal(blockedRes.statusCode, 429);
        assert.ok(blockedRes.headers["Retry-After"]);
    } finally {
        process.env.NODE_ENV = prevEnv;
    }
});

test("isValidEmail validates email format accurately", () => {
    assert.equal(isValidEmail("admin@calibo.com"), true);
    assert.equal(isValidEmail("not-an-email"), false);
    assert.equal(isValidEmail("user@domain"), false);
});

test("validateEnv throws when required variables are missing", () => {
    assert.throws(
        () => validateEnv({ DB_HOST: "localhost", DB_USER: "root" }),
        /Missing required environment variable/
    );
    assert.doesNotThrow(() =>
        validateEnv({ DB_HOST: "localhost", DB_USER: "root", DB_NAME: "calibo", JWT_SECRET: "secret" })
    );
});

test("adminResetPassword updates user password and creates notification", async (t) => {
    const queries = [];
    t.mock.method(db, "execute", async (sql, params) => {
        queries.push({ sql, params });
        if (sql.includes("SELECT user_id")) {
            return [[{ user_id: 5, email: "learner2@calibo.com", role: "learner" }]];
        }
        return [{ affectedRows: 1 }];
    });

    const res = createMockRes();
    await authController.adminResetPassword(
        { params: { id: "5" }, body: { new_password: "NewPassword@123" } },
        res
    );
    assert.equal(res.statusCode, 200);
    assert.match(res.body.message, /learner2@calibo\.com/);
    assert.equal(queries.length, 3);
});
