const test = require("node:test");
const assert = require("node:assert/strict");
const { summarizeAttendanceRows } = require("../controllers/reportController");

test("summarizeAttendanceRows matches BRD Sec 5.6 calculation example", () => {
    const rows = [
        ...Array.from({ length: 16 }, () => ({ status: "Present" })),
        ...Array.from({ length: 2 }, () => ({ status: "Late" })),
        ...Array.from({ length: 2 }, () => ({ status: "Absent" })),
        ...Array.from({ length: 2 }, () => ({ status: "On Leave" }))
    ];
    const summary = summarizeAttendanceRows(10, rows);
    assert.equal(summary.total_working_days, 22);
    assert.equal(summary.countable_working_days, 20);
    assert.equal(summary.present_days, 16);
    assert.equal(summary.late_days, 2);
    assert.equal(summary.absent_days, 2);
    assert.equal(summary.approved_leave_days, 2);
    assert.equal(summary.attendance_percentage, 90);
});

test("summarizeAttendanceRows returns 0% when there are no countable working days", () => {
    const summary = summarizeAttendanceRows(1, [{ status: "On Leave" }]);
    assert.equal(summary.countable_working_days, 0);
    assert.equal(summary.attendance_percentage, 0);
});
