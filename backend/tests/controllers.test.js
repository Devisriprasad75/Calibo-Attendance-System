const test = require("node:test");
const assert = require("node:assert/strict");
const db = require("../config/db");
const attendanceController = require("../controllers/attendanceController");
const batchController = require("../controllers/batchController");
const leaveController = require("../controllers/leaveController");
const reportController = require("../controllers/reportController");

const createMockRes = () => {
    const res = { statusCode: 200, body: null, headers: {} };
    res.setHeader = (key, value) => { res.headers[key] = value; };
    res.send = (payload) => { res.body = payload; return res; };
    res.status = (code) => {
        res.statusCode = code;
        return {
            json: (payload) => {
                res.body = payload;
                return res;
            },
            send: (payload) => {
                res.body = payload;
                return res;
            }
        };
    };
    return res;
};

const createConnectionStub = (executeImpl) => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    execute: executeImpl
});

test("saveAttendance rejects future dates", async (t) => {
    const conn = createConnectionStub(async () => [[]]);
    t.mock.method(db, "getConnection", async () => conn);

    const res = createMockRes();
    await attendanceController.saveAttendance(
        {
            user: { user_id: 1, role: "admin" },
            body: {
                batch_id: 1,
                attendance_date: "2099-12-31",
                records: [{ learner_id: 1, status: "Present" }]
            }
        },
        res
    );
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /future dates/i);
});

test("saveAttendance rejects marking attendance on a holiday", async (t) => {
    const conn = createConnectionStub(async (sql) => {
        if (sql.includes("FROM batches")) {
            return [[{ batch_id: 1, status: "Active", start_date: "2026-01-01", end_date: "2026-12-31" }]];
        }
        if (sql.includes("FROM holidays")) {
            return [[{ holiday_name: "Academy Foundation Day" }]];
        }
        return [[]];
    });
    t.mock.method(db, "getConnection", async () => conn);

    const res = createMockRes();
    await attendanceController.saveAttendance(
        {
            user: { user_id: 1, role: "admin" },
            body: {
                batch_id: 1,
                attendance_date: "2026-12-06",
                records: [{ learner_id: 1, status: "Present" }]
            }
        },
        res
    );
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /holiday/i);
});

test("correctAttendance blocks trainer from overwriting On Leave", async (t) => {
    const conn = createConnectionStub(async (sql) => {
        if (sql.includes("FROM attendance WHERE attendance_id")) {
            return [[{ attendance_id: 11, learner_id: 2, batch_id: 1, attendance_date: "2026-12-10", status: "On Leave", remarks: null }]];
        }
        if (sql.includes("FROM trainers WHERE user_id")) {
            return [[{ trainer_id: 3 }]];
        }
        if (sql.includes("FROM trainer_batches")) {
            return [[{ assignment_id: 1 }]];
        }
        if (sql.includes("FROM leave_applications")) {
            return [[{ leave_id: 5 }]];
        }
        return [[]];
    });
    t.mock.method(db, "getConnection", async () => conn);

    const res = createMockRes();
    await attendanceController.correctAttendance(
        {
            params: { id: "11" },
            user: { user_id: 4, role: "trainer" },
            body: { status: "Present", remarks: "Mistake" }
        },
        res
    );
    assert.equal(res.statusCode, 403);
    assert.match(res.body.message, /Approved leave attendance cannot be overwritten/i);
});

test("applyLeave rejects multi-day Half Day requests", async () => {
    const res = createMockRes();
    await leaveController.applyLeave(
        {
            user: { user_id: 10, role: "learner" },
            body: {
                leave_type: "Half Day",
                from_date: "2026-12-15",
                to_date: "2026-12-16",
                reason: "Personal work"
            }
        },
        res
    );
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /single date/i);
});

test("getBatchReport aggregates batch metrics accurately", async (t) => {
    let capturedParams = null;
    t.mock.method(db, "execute", async (_sql, params) => {
        capturedParams = params;
        return [[
            {
                batch_id: 1,
                batch_name: "AI Academy Batch-1",
                course_name: "Artificial Intelligence",
                status: "Active",
                total_learners: 2,
                present_days: 16,
                absent_days: 2,
                late_days: 2,
                approved_leave_days: 2
            }
        ]];
    });

    const res = createMockRes();
    await reportController.getBatchReport(
        { user: { user_id: 1, role: "admin" }, query: { month: "2026-12" } },
        res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.report.length, 1);
    assert.equal(res.body.report[0].average_attendance_percentage, 90);
    assert.deepEqual(capturedParams, ["2026-12-31", "2026-12-01", "2026-12-01", "2026-12-31"]);
});

test("createBatch validates YYYY-MM-DD date strings", async () => {
    const res = createMockRes();
    await batchController.createBatch(
        {
            body: {
                batch_name: "Test Batch",
                course_name: "AI",
                start_date: "2026-02-30",
                end_date: "2026-06-30"
            }
        },
        res
    );
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /YYYY-MM-DD/i);
});

test("getDailyAttendance returns holiday metadata when date is a holiday", async (t) => {
    const conn = createConnectionStub(async (sql) => {
        if (sql.includes("FROM batches")) {
            return [[{ batch_id: 1, batch_name: "AI Batch", course_name: "AI", status: "Active" }]];
        }
        if (sql.includes("FROM holidays")) {
            return [[{ holiday_id: 2, holiday_name: "Christmas Day", description: "Public holiday" }]];
        }
        return [[]];
    });
    t.mock.method(db, "getConnection", async () => conn);

    const res = createMockRes();
    await attendanceController.getDailyAttendance(
        { user: { user_id: 1, role: "admin" }, query: { batch_id: "1", date: "2026-12-25" } },
        res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.holiday?.holiday_name, "Christmas Day");
});
