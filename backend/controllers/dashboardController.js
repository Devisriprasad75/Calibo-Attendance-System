const db = require("../config/db");
const { calculateLearnerSummary } = require("./reportController");
const { getLocalToday, toDateOnly } = require("../utils/dateUtils");

const getToday = () => getLocalToday();

const adminDashboard = async (_req, res) => {
    try {
        const today = getToday();
        const [learners] = await db.execute(
            `SELECT COUNT(*) AS total
             FROM learners l
             JOIN users u ON l.user_id = u.user_id
             WHERE u.is_active = 1`
        );
        const [trainers] = await db.execute(
            `SELECT COUNT(*) AS total
             FROM trainers t
             JOIN users u ON t.user_id = u.user_id
             WHERE u.is_active = 1`
        );
        const [batches] = await db.execute("SELECT COUNT(*) AS total FROM batches WHERE status = 'Active'");
        const [todayPresent] = await db.execute(
            `SELECT COUNT(DISTINCT a.learner_id) AS total FROM attendance a
             LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
             WHERE a.attendance_date = ? AND a.status IN ('Present', 'Late')
               AND h.holiday_id IS NULL`,
            [today]
        );
        const [todayAbsent] = await db.execute(
            `SELECT COUNT(DISTINCT a.learner_id) AS total FROM attendance a
             LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
             WHERE a.attendance_date = ? AND a.status = 'Absent'
               AND h.holiday_id IS NULL`,
            [today]
        );
        const [todayOnLeave] = await db.execute(
            `SELECT COUNT(DISTINCT a.learner_id) AS total FROM attendance a
             LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
             WHERE a.attendance_date = ? AND a.status = 'On Leave'
               AND h.holiday_id IS NULL`,
            [today]
        );
        const [approvedLeaves] = await db.execute(
            "SELECT COUNT(*) AS total FROM leave_applications WHERE status = 'Approved'"
        );
        const [pendingLeaves] = await db.execute(
            "SELECT COUNT(*) AS total FROM leave_applications WHERE status = 'Pending'"
        );
        const [overallAttendance] = await db.execute(
            `SELECT
                SUM(a.status IN ('Present', 'Late')) AS attended,
                SUM(a.status IN ('Present', 'Absent', 'Late')) AS countable
             FROM attendance a
             LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
             WHERE h.holiday_id IS NULL`
        );
        const countable = Number(overallAttendance[0].countable || 0);
        const overallPercentage = countable
            ? Number(((Number(overallAttendance[0].attended || 0) / countable) * 100).toFixed(2))
            : 0;

        const [recentPendingLeaves] = await db.execute(
            `SELECT la.leave_id, la.leave_type, la.from_date, la.to_date, la.reason, la.submission_date,
                    l.full_name, b.batch_name
             FROM leave_applications la
             JOIN learners l ON la.learner_id = l.learner_id
             LEFT JOIN learner_batches lb ON lb.learner_id = l.learner_id AND lb.assigned_to IS NULL
             LEFT JOIN batches b ON lb.batch_id = b.batch_id
             WHERE la.status = 'Pending'
             ORDER BY la.submission_date DESC, la.leave_id DESC
             LIMIT 5`
        );

        const [batchOverview] = await db.execute(
            `SELECT b.batch_id, b.batch_name, b.course_name,
                    tr.assigned_trainers,
                    COALESCE(lr.learner_count, 0) AS learner_count,
                    COALESCE(att.today_marked_count, 0) AS today_marked_count,
                    att.attendance_percentage
             FROM batches b
             LEFT JOIN (
                 SELECT tb.batch_id,
                        GROUP_CONCAT(DISTINCT t.full_name ORDER BY t.full_name SEPARATOR ', ') AS assigned_trainers
                 FROM trainer_batches tb
                 JOIN trainers t ON tb.trainer_id = t.trainer_id
                 WHERE tb.assigned_to IS NULL
                 GROUP BY tb.batch_id
             ) tr ON tr.batch_id = b.batch_id
             LEFT JOIN (
                 SELECT lb.batch_id,
                        COUNT(DISTINCT lb.learner_id) AS learner_count
                 FROM learner_batches lb
                 WHERE lb.assigned_to IS NULL
                 GROUP BY lb.batch_id
             ) lr ON lr.batch_id = b.batch_id
             LEFT JOIN (
                 SELECT a.batch_id,
                        COUNT(DISTINCT CASE WHEN a.attendance_date = ? THEN a.attendance_id END) AS today_marked_count,
                        ROUND(
                            100 * SUM(CASE WHEN h.holiday_id IS NULL AND a.status IN ('Present', 'Late') THEN 1 ELSE 0 END) /
                            NULLIF(SUM(CASE WHEN h.holiday_id IS NULL AND a.status IN ('Present', 'Absent', 'Late') THEN 1 ELSE 0 END), 0),
                            2
                        ) AS attendance_percentage
                 FROM attendance a
                 LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
                 GROUP BY a.batch_id
             ) att ON att.batch_id = b.batch_id
             WHERE b.status = 'Active'
             ORDER BY b.batch_name`,
            [today]
        );

        res.status(200).json({
            message: "Admin dashboard fetched successfully",
            dashboard: {
                total_learners: learners[0].total,
                total_trainers: trainers[0].total,
                active_batches: batches[0].total,
                today_present: todayPresent[0].total,
                today_absent: todayAbsent[0].total,
                today_on_leave: todayOnLeave[0].total,
                approved_leaves: approvedLeaves[0].total,
                pending_leave_applications: pendingLeaves[0].total,
                overall_attendance_percentage: overallPercentage,
                recent_pending_leaves: recentPendingLeaves,
                batch_overview: batchOverview
            }
        });
    } catch (error) {
        console.error("Admin Dashboard Error:", error);
        res.status(500).json({ message: "Failed to fetch dashboard" });
    }
};

const trainerDashboard = async (req, res) => {
    try {
        const [trainers] = await db.execute(
            "SELECT trainer_id FROM trainers WHERE user_id = ?",
            [req.user.user_id]
        );
        if (trainers.length === 0) {
            return res.status(404).json({ message: "Trainer profile not found" });
        }
        const trainerId = trainers[0].trainer_id;
        const today = getToday();

        const [batches] = await db.execute(
            `SELECT DISTINCT b.batch_id, b.batch_name, b.course_name, b.status,
                    COALESCE(lc.learner_count, 0) AS learner_count,
                    att.attendance_percentage
             FROM trainer_batches tb
             JOIN batches b ON tb.batch_id = b.batch_id
             LEFT JOIN (
                 SELECT lb.batch_id, COUNT(DISTINCT lb.learner_id) AS learner_count
                 FROM learner_batches lb
                 JOIN learners l ON l.learner_id = lb.learner_id
                 JOIN users u ON u.user_id = l.user_id
                 WHERE u.is_active = 1
                   AND lb.assigned_from <= ?
                   AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
                 GROUP BY lb.batch_id
             ) lc ON lc.batch_id = b.batch_id
             LEFT JOIN (
                 SELECT a.batch_id,
                        ROUND(
                            100 * SUM(CASE WHEN a.status IN ('Present', 'Late') THEN 1 ELSE 0 END) /
                            NULLIF(SUM(CASE WHEN a.status IN ('Present', 'Absent', 'Late') THEN 1 ELSE 0 END), 0),
                            2
                        ) AS attendance_percentage
                 FROM attendance a
                 LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
                 WHERE h.holiday_id IS NULL
                 GROUP BY a.batch_id
             ) att ON att.batch_id = b.batch_id
             WHERE tb.trainer_id = ?
               AND b.status = 'Active'
               AND tb.assigned_from <= ?
               AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
             ORDER BY b.batch_name`,
            [today, today, trainerId, today, today]
        );
        const [learnerCount] = await db.execute(
            `SELECT COUNT(DISTINCT lb.learner_id) AS total
             FROM learner_batches lb
             JOIN trainer_batches tb ON lb.batch_id = tb.batch_id
             JOIN batches b ON b.batch_id = tb.batch_id
             JOIN learners l ON l.learner_id = lb.learner_id
             JOIN users u ON u.user_id = l.user_id
             WHERE tb.trainer_id = ?
               AND b.status = 'Active'
               AND u.is_active = 1
               AND lb.assigned_from <= ?
               AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
               AND tb.assigned_from <= ?
               AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)`,
            [trainerId, today, today, today, today]
        );
        const [todaySummary] = await db.execute(
            `SELECT
                COUNT(DISTINCT CASE WHEN a.status IN ('Present','Late') THEN a.learner_id END) AS present,
                COUNT(DISTINCT CASE WHEN a.status = 'Absent' THEN a.learner_id END) AS absent,
                COUNT(DISTINCT CASE WHEN a.status = 'On Leave' THEN a.learner_id END) AS on_leave
             FROM attendance a
             LEFT JOIN holidays h ON h.holiday_date = a.attendance_date
             WHERE a.attendance_date = ?
               AND h.holiday_id IS NULL
               AND a.batch_id IN (
                    SELECT tb.batch_id FROM trainer_batches tb
                    JOIN batches b ON b.batch_id = tb.batch_id
                    WHERE tb.trainer_id = ?
                      AND b.status = 'Active'
                      AND tb.assigned_from <= ?
                      AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
               )`,
            [today, trainerId, today, today]
        );
        const [pendingLeaves] = await db.execute(
            `SELECT COUNT(DISTINCT la.leave_id) AS total
             FROM leave_applications la
             JOIN learner_batches lb ON la.learner_id = lb.learner_id
             JOIN trainer_batches tb ON lb.batch_id = tb.batch_id
             WHERE tb.trainer_id = ?
               AND tb.assigned_from <= la.to_date
               AND (tb.assigned_to IS NULL OR tb.assigned_to >= la.from_date)
               AND lb.assigned_from <= la.to_date
               AND (lb.assigned_to IS NULL OR lb.assigned_to >= la.from_date)
               AND la.status = 'Pending'`,
            [trainerId]
        );

        res.status(200).json({
            message: "Trainer dashboard fetched successfully",
            dashboard: {
                assigned_batches: batches,
                learner_count: learnerCount[0].total,
                today_present: todaySummary[0].present || 0,
                today_absent: todaySummary[0].absent || 0,
                today_on_leave: todaySummary[0].on_leave || 0,
                pending_leave_applications: pendingLeaves[0].total
            }
        });
    } catch (error) {
        console.error("Trainer Dashboard Error:", error);
        res.status(500).json({ message: "Failed to fetch dashboard" });
    }
};

const learnerDashboard = async (req, res) => {
    try {
        const [learners] = await db.execute(
            `SELECT l.*, u.email, u.is_active
             FROM learners l JOIN users u ON l.user_id = u.user_id
             WHERE l.user_id = ?`,
            [req.user.user_id]
        );
        if (learners.length === 0) {
            return res.status(404).json({ message: "Learner profile not found" });
        }
        const learner = learners[0];
        const [batchRows] = await db.execute(
            `SELECT b.* FROM learner_batches lb
             JOIN batches b ON lb.batch_id = b.batch_id
             WHERE lb.learner_id = ? AND lb.assigned_to IS NULL`,
            [learner.learner_id]
        );

        const today = getToday();
        const summary = await calculateLearnerSummary(
            learner.learner_id,
            learner.joining_date
                ? toDateOnly(learner.joining_date)
                : "2020-01-01",
            today,
            null
        );
        const [recent] = await db.execute(
            `SELECT attendance_date, status, remarks
             FROM attendance
             WHERE learner_id = ?
             ORDER BY attendance_date DESC
             LIMIT 10`,
            [learner.learner_id]
        );
        const [pending] = await db.execute(
            `SELECT COUNT(*) AS total FROM leave_applications
             WHERE learner_id = ? AND status = 'Pending'`,
            [learner.learner_id]
        );

        res.status(200).json({
            message: "Learner dashboard fetched successfully",
            dashboard: {
                profile: learner,
                batch: batchRows[0] || null,
                ...summary,
                recent_attendance: recent,
                pending_leave_applications: pending[0].total
            }
        });
    } catch (error) {
        console.error("Learner Dashboard Error:", error);
        res.status(500).json({ message: "Failed to fetch dashboard" });
    }
};

module.exports = { adminDashboard, trainerDashboard, learnerDashboard };
