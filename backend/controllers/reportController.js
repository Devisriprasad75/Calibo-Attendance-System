const db = require("../config/db");
const {
    isValidDate,
    isPositiveId,
    toDateOnly,
    getDateRange
} = require("../utils/dateUtils");
const { toCsv } = require("../utils/csvUtils");

/**
 * Pure attendance summary calculation following BRD Sec 5.6:
 * Countable working days = Present + Absent + Late (Approved Leave & Holidays excluded)
 * Attendance Percentage = ((Present + Late) / Countable working days) * 100
 */
const summarizeAttendanceRows = (learnerId, attendanceRows) => {
    const present = attendanceRows.filter((row) => row.status === "Present").length;
    const absent = attendanceRows.filter((row) => row.status === "Absent").length;
    const late = attendanceRows.filter((row) => row.status === "Late").length;
    const approvedLeave = attendanceRows.filter((row) => row.status === "On Leave").length;
    const totalWorkingDays = present + absent + late + approvedLeave;
    const countableWorkingDays = present + absent + late;

    return {
        learner_id: learnerId,
        total_working_days: totalWorkingDays,
        countable_working_days: countableWorkingDays,
        present_days: present,
        absent_days: absent,
        late_days: late,
        approved_leave_days: approvedLeave,
        attendance_percentage: countableWorkingDays
            ? Number((((present + late) / countableWorkingDays) * 100).toFixed(2))
            : 0
    };
};

const calculateLearnerSummary = async (learnerId, startDate, endDate, batchId) => {
    const [attendance] = await db.execute(
        `SELECT a.attendance_date, a.status
         FROM attendance a
         LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
         WHERE a.learner_id = ?
           AND a.attendance_date >= ? AND a.attendance_date <= ?
           AND h.holiday_id IS NULL
           AND (? IS NULL OR a.batch_id = ?)
         ORDER BY a.attendance_date`,
        [learnerId, startDate, endDate, batchId || null, batchId || null]
    );

    return summarizeAttendanceRows(learnerId, attendance);
};

const trainerHasBatchAccess = async (userId, batchId, startDate, endDate) => {
    const [access] = await db.execute(
        `SELECT 1
         FROM trainer_batches tb
         JOIN trainers t ON tb.trainer_id = t.trainer_id
         WHERE t.user_id = ? AND tb.batch_id = ?
           AND tb.assigned_from <= ?
           AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
         LIMIT 1`,
        [userId, batchId, endDate, startDate]
    );
    return access.length > 0;
};

const getDailyReport = async (req, res) => {
    const { batch_id, date, format } = req.query;
    if (!isPositiveId(batch_id) || !isValidDate(date)) {
        return res.status(400).json({ message: "Valid batch_id and date are required" });
    }

    try {
        if (req.user.role === "trainer") {
            if (!(await trainerHasBatchAccess(req.user.user_id, batch_id, date, date))) {
                return res.status(403).json({ message: "You do not have access to this batch" });
            }
        }

        const [learners] = await db.execute(
            `SELECT l.learner_id, l.full_name, a.status, a.remarks
             FROM learner_batches lb
             JOIN learners l ON lb.learner_id = l.learner_id
             JOIN users u ON l.user_id = u.user_id AND u.is_active = 1
             LEFT JOIN attendance a
               ON a.learner_id = l.learner_id
              AND a.batch_id = lb.batch_id
              AND a.attendance_date = ?
             WHERE lb.batch_id = ?
               AND lb.assigned_from <= ?
               AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
             ORDER BY l.full_name`,
            [date, batch_id, date, date]
        );
        const totals = learners.reduce((result, learner) => {
            if (learner.status === "Present") result.present++;
            if (learner.status === "Absent") result.absent++;
            if (learner.status === "Late") result.late++;
            if (learner.status === "On Leave") result.on_leave++;
            return result;
        }, { present: 0, absent: 0, late: 0, on_leave: 0 });

        if (format === "csv") {
            const headers = ["learner_id", "full_name", "status", "remarks"];
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", "attachment; filename=daily-attendance-report.csv");
            return res.send(`\uFEFF${toCsv(headers, learners)}`);
        }

        res.status(200).json({
            message: "Daily attendance report generated successfully",
            batch_id: Number(batch_id),
            date,
            totals,
            learners
        });
    } catch (error) {
        console.error("Daily Attendance Report Error:", error);
        res.status(500).json({ message: "Failed to generate daily attendance report" });
    }
};

const getReport = async (req, res) => {
    const { month, date, batch_id, learner_id, format } = req.query;
    if (month && !/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ message: "Month must be in YYYY-MM format" });
    }
    if (month && !isValidDate(`${month}-01`)) {
        return res.status(400).json({ message: "Invalid month" });
    }
    if (date && !isValidDate(date)) {
        return res.status(400).json({ message: "Invalid date format" });
    }
    if (batch_id && !isPositiveId(batch_id)) {
        return res.status(400).json({ message: "Invalid batch_id" });
    }
    if (learner_id && !isPositiveId(learner_id)) {
        return res.status(400).json({ message: "Invalid learner_id" });
    }

    const { startDate, endDate } = getDateRange(month, date);
    try {
        if (req.user.role === "trainer" && batch_id) {
            if (!(await trainerHasBatchAccess(req.user.user_id, batch_id, startDate, endDate))) {
                return res.status(403).json({ message: "You do not have access to this batch" });
            }
        }
        let learnerScope = "";
        const scopeParams = [];

        if (req.user.role === "learner") {
            if (learner_id) {
                const [requestedLearner] = await db.execute(
                    "SELECT learner_id FROM learners WHERE learner_id = ? AND user_id = ?",
                    [learner_id, req.user.user_id]
                );
                if (requestedLearner.length === 0) {
                    return res.status(403).json({ message: "You can only view your own report" });
                }
            }
            learnerScope = " AND l.user_id = ?";
            scopeParams.push(req.user.user_id);
        } else if (req.user.role === "trainer") {
            learnerScope = ` AND EXISTS (
                SELECT 1
                FROM trainer_batches tb
                JOIN trainers t ON t.trainer_id = tb.trainer_id
                WHERE t.user_id = ?
                  AND tb.batch_id = lb.batch_id
                  AND tb.assigned_from <= ?
                  AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
                  AND lb.assigned_from <= ?
                  AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
            )`;
            scopeParams.push(req.user.user_id, endDate, startDate, endDate, startDate);
        }

        if (learner_id) {
            learnerScope += " AND l.learner_id = ?";
            scopeParams.push(learner_id);
        }
        if (batch_id) {
            learnerScope += " AND lb.batch_id = ?";
            scopeParams.push(batch_id);
        }

        const [learners] = await db.execute(
            `SELECT DISTINCT l.learner_id, l.full_name, l.mobile, l.joining_date,
                    u.email, u.is_active,
                    lb.batch_id, b.batch_name, b.course_name
             FROM learners l
             JOIN users u ON u.user_id = l.user_id
             JOIN learner_batches lb ON lb.learner_id = l.learner_id
             JOIN batches b ON b.batch_id = lb.batch_id
             WHERE lb.assigned_from <= ? AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
               ${learnerScope}
             ORDER BY l.full_name, b.batch_name`,
            [endDate, startDate, ...scopeParams]
        );

        const report = [];
        const seen = new Set();
        for (const learner of learners) {
            const key = `${learner.learner_id}:${batch_id || learner.batch_id}`;
            if (seen.has(key)) continue;
            seen.add(key);
            const summary = await calculateLearnerSummary(
                learner.learner_id,
                startDate,
                endDate,
                batch_id || learner.batch_id
            );
            report.push({
                ...summary,
                full_name: learner.full_name,
                email: learner.email,
                mobile: learner.mobile,
                joining_date: learner.joining_date ? toDateOnly(learner.joining_date) : null,
                is_active: learner.is_active,
                batch_id: learner.batch_id,
                batch_name: learner.batch_name,
                course_name: learner.course_name
            });
        }

        if (format === "csv") {
            const headers = [
                "learner_id", "full_name", "batch_name", "total_working_days",
                "countable_working_days", "present_days", "absent_days",
                "late_days", "approved_leave_days", "attendance_percentage"
            ];
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", "attachment; filename=attendance-report.csv");
            return res.send(`\uFEFF${toCsv(headers, report)}`);
        }

        res.status(200).json({
            message: "Attendance report generated successfully",
            period: { start_date: startDate, end_date: endDate },
            report
        });
    } catch (error) {
        console.error("Generate Report Error:", error);
        res.status(500).json({ message: "Failed to generate attendance report" });
    }
};

const getBatchReport = async (req, res) => {
    const { month, date, batch_id, format } = req.query;
    if (month && (!/^\d{4}-\d{2}$/.test(month) || !isValidDate(`${month}-01`))) {
        return res.status(400).json({ message: "Month must be a valid YYYY-MM value" });
    }
    if (date && !isValidDate(date)) {
        return res.status(400).json({ message: "Invalid date format" });
    }
    if (batch_id && !isPositiveId(batch_id)) {
        return res.status(400).json({ message: "Invalid batch_id" });
    }

    const { startDate, endDate } = getDateRange(month, date);
    try {
        if (req.user.role === "trainer" && batch_id) {
            if (!(await trainerHasBatchAccess(req.user.user_id, batch_id, startDate, endDate))) {
                return res.status(403).json({ message: "You do not have access to this batch" });
            }
        }
        const clauses = [];
        const params = [endDate, startDate, startDate, endDate];

        if (batch_id) {
            clauses.push("b.batch_id = ?");
            params.push(batch_id);
        }
        if (req.user.role === "trainer") {
            clauses.push(`EXISTS (
                SELECT 1
                FROM trainer_batches tb
                JOIN trainers t ON t.trainer_id = tb.trainer_id
                WHERE t.user_id = ?
                  AND tb.batch_id = b.batch_id
                  AND tb.assigned_from <= ?
                  AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
            )`);
            params.push(req.user.user_id, endDate, startDate);
        }

        const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
        const [batches] = await db.execute(
            `SELECT b.batch_id, b.batch_name, b.course_name, b.status,
                    COALESCE(lb_agg.total_learners, 0) AS total_learners,
                    COALESCE(att_agg.present_days, 0) AS present_days,
                    COALESCE(att_agg.absent_days, 0) AS absent_days,
                    COALESCE(att_agg.late_days, 0) AS late_days,
                    COALESCE(att_agg.approved_leave_days, 0) AS approved_leave_days
             FROM batches b
             LEFT JOIN (
                 SELECT batch_id, COUNT(DISTINCT learner_id) AS total_learners
                 FROM learner_batches
                 WHERE assigned_from <= ?
                   AND (assigned_to IS NULL OR assigned_to >= ?)
                 GROUP BY batch_id
             ) lb_agg ON lb_agg.batch_id = b.batch_id
             LEFT JOIN (
                 SELECT a.batch_id,
                        SUM(a.status = 'Present') AS present_days,
                        SUM(a.status = 'Absent') AS absent_days,
                        SUM(a.status = 'Late') AS late_days,
                        SUM(a.status = 'On Leave') AS approved_leave_days
                 FROM attendance a
                 LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
                 WHERE a.attendance_date >= ?
                   AND a.attendance_date <= ?
                   AND h.holiday_id IS NULL
                 GROUP BY a.batch_id
             ) att_agg ON att_agg.batch_id = b.batch_id
             ${where}
             ORDER BY b.batch_name`,
            params
        );

        const report = batches.map((row) => {
            const present = Number(row.present_days || 0);
            const absent = Number(row.absent_days || 0);
            const late = Number(row.late_days || 0);
            const approvedLeave = Number(row.approved_leave_days || 0);
            const countable = present + absent + late;
            return {
                batch_id: row.batch_id,
                batch_name: row.batch_name,
                course_name: row.course_name,
                status: row.status,
                total_learners: Number(row.total_learners || 0),
                present_days: present,
                absent_days: absent,
                late_days: late,
                approved_leave_days: approvedLeave,
                total_working_days: countable + approvedLeave,
                countable_working_days: countable,
                average_attendance_percentage: countable
                    ? Number((((present + late) / countable) * 100).toFixed(2))
                    : 0
            };
        });

        if (format === "csv") {
            const headers = [
                "batch_id", "batch_name", "course_name", "status",
                "total_learners", "present_days", "absent_days",
                "late_days", "approved_leave_days", "average_attendance_percentage"
            ];
            res.setHeader("Content-Type", "text/csv; charset=utf-8");
            res.setHeader("Content-Disposition", "attachment; filename=batch-attendance-report.csv");
            return res.send(`\uFEFF${toCsv(headers, report)}`);
        }

        res.status(200).json({
            message: "Batch attendance report generated successfully",
            period: { start_date: startDate, end_date: endDate },
            report
        });
    } catch (error) {
        console.error("Generate Batch Report Error:", error);
        res.status(500).json({ message: "Failed to generate batch attendance report" });
    }
};

module.exports = {
    getReport,
    getDailyReport,
    getBatchReport,
    calculateLearnerSummary,
    summarizeAttendanceRows
};
