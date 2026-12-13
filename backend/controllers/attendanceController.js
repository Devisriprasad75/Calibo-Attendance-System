const db = require("../config/db");
const { getNumericSetting } = require("./settingsController");
const {
    isValidDate,
    toDateOnly,
    getLocalToday,
    daysBetweenDates
} = require("../utils/dateUtils");

const getCurrentTrainerId = async (connection, userId) => {
    const [rows] = await connection.execute(
        "SELECT trainer_id FROM trainers WHERE user_id = ?",
        [userId]
    );
    return rows.length ? rows[0].trainer_id : null;
};

const ensureBatchAccess = async (connection, reqUser, batchId, attendanceDate) => {
    if (reqUser.role === "admin") return true;
    if (reqUser.role !== "trainer") return false;

    const trainerId = await getCurrentTrainerId(connection, reqUser.user_id);
    if (!trainerId) return false;

    const dateOnly = toDateOnly(attendanceDate);
    const [rows] = await connection.execute(
        `SELECT assignment_id
         FROM trainer_batches
         WHERE trainer_id = ? AND batch_id = ?
           AND assigned_from <= ?
           AND (assigned_to IS NULL OR assigned_to >= ?)`,
        [trainerId, batchId, dateOnly, dateOnly]
    );
    return rows.length > 0;
};

const getMyBatches = async (req, res) => {
    try {
        const includeAll = req.query.include_all === "1";
        const today = getLocalToday();
        if (req.user.role === "admin") {
            const sql = includeAll
                ? "SELECT * FROM batches ORDER BY (status = 'Active') DESC, batch_name"
                : "SELECT * FROM batches WHERE status = 'Active' ORDER BY batch_name";
            const [batches] = await db.execute(sql);
            return res.status(200).json({ message: "Batches fetched successfully", batches });
        }

        const [trainers] = await db.execute(
            "SELECT trainer_id FROM trainers WHERE user_id = ?",
            [req.user.user_id]
        );
        if (trainers.length === 0) {
            return res.status(404).json({ message: "Trainer profile not found" });
        }

        const activeBatchClause = includeAll ? "" : "AND b.status = 'Active'";
        const [batches] = await db.execute(
            `SELECT b.*, tb.assigned_from, tb.assigned_to
             FROM trainer_batches tb
             JOIN batches b ON tb.batch_id = b.batch_id
             WHERE tb.trainer_id = ?
               ${activeBatchClause}
               AND tb.assigned_from <= ?
               AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
             ORDER BY (b.status = 'Active') DESC, b.batch_name`,
            [trainers[0].trainer_id, today, today]
        );
        res.status(200).json({ message: "Assigned batches fetched successfully", batches });
    } catch (error) {
        console.error("Get Attendance Batches Error:", error);
        res.status(500).json({ message: "Failed to fetch batches" });
    }
};

const getBatchRoster = async (req, res) => {
    const batchId = req.params.id;
    const rosterDate = req.query.date || getLocalToday();
    if (!/^\d+$/.test(batchId) || !isValidDate(rosterDate)) {
        return res.status(400).json({ message: "Valid batch ID and date are required" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        if (!(await ensureBatchAccess(connection, req.user, batchId, rosterDate))) {
            return res.status(403).json({ message: "You do not have access to this batch" });
        }

        const [batches] = await connection.execute(
            "SELECT batch_id, batch_name, course_name, start_date, end_date, status FROM batches WHERE batch_id = ?",
            [batchId]
        );
        if (batches.length === 0) {
            return res.status(404).json({ message: "Batch not found" });
        }

        const [learners] = await connection.execute(
            `SELECT l.learner_id, l.full_name, l.mobile, u.email, u.is_active,
                    lb.assigned_from, lb.assigned_to
             FROM learner_batches lb
             JOIN learners l ON lb.learner_id = l.learner_id
             JOIN users u ON l.user_id = u.user_id
             WHERE lb.batch_id = ?
               AND lb.assigned_from <= ?
               AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
             ORDER BY l.full_name`,
            [batchId, rosterDate, rosterDate]
        );
        const [trainers] = await connection.execute(
            `SELECT t.trainer_id, t.full_name, t.mobile, u.email,
                    tb.assigned_from, tb.assigned_to
             FROM trainer_batches tb
             JOIN trainers t ON tb.trainer_id = t.trainer_id
             JOIN users u ON t.user_id = u.user_id
             WHERE tb.batch_id = ?
               AND tb.assigned_from <= ?
               AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
             ORDER BY t.full_name`,
            [batchId, rosterDate, rosterDate]
        );

        res.status(200).json({
            message: "Batch details fetched successfully",
            batch: batches[0],
            date: rosterDate,
            learners,
            trainers
        });
    } catch (error) {
        console.error("Get Batch Roster Error:", error);
        res.status(500).json({ message: "Failed to fetch batch details" });
    } finally {
        if (connection) connection.release();
    }
};

const getDailyAttendance = async (req, res) => {
    const batchId = req.query.batch_id;
    const attendanceDate = req.query.date;

    if (!batchId || !attendanceDate || !isValidDate(attendanceDate)) {
        return res.status(400).json({ message: "Valid batch_id and date are required" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        if (!(await ensureBatchAccess(connection, req.user, batchId, attendanceDate))) {
            return res.status(403).json({ message: "You do not have access to this batch" });
        }

        const [batches] = await connection.execute(
            "SELECT batch_id, batch_name, course_name, start_date, end_date, status FROM batches WHERE batch_id = ?",
            [batchId]
        );
        if (batches.length === 0) {
            return res.status(404).json({ message: "Batch not found" });
        }

        const [holidays] = await connection.execute(
            "SELECT holiday_id, holiday_name, description FROM holidays WHERE holiday_date = ?",
            [attendanceDate]
        );

        const [learners] = await connection.execute(
            `SELECT l.learner_id, l.full_name, l.mobile,
                    u.is_active,
                    a.attendance_id, a.status, a.remarks,
                    CASE WHEN EXISTS (
                        SELECT 1 FROM leave_applications la
                        WHERE la.learner_id = l.learner_id
                          AND la.status = 'Approved'
                          AND la.from_date <= ?
                          AND la.to_date >= ?
                    ) THEN 1 ELSE 0 END AS on_leave
             FROM learner_batches lb
             JOIN learners l ON lb.learner_id = l.learner_id
             JOIN users u ON l.user_id = u.user_id
             LEFT JOIN attendance a
               ON a.learner_id = l.learner_id
              AND a.batch_id = lb.batch_id
              AND a.attendance_date = ?
             WHERE lb.batch_id = ?
               AND lb.assigned_from <= ?
               AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
               AND u.is_active = 1
             ORDER BY l.full_name`,
            [attendanceDate, attendanceDate, attendanceDate, batchId, attendanceDate, attendanceDate]
        );

        res.status(200).json({
            message: "Daily attendance fetched successfully",
            date: attendanceDate,
            batch: batches[0],
            holiday: holidays[0] || null,
            learners
        });
    } catch (error) {
        console.error("Get Daily Attendance Error:", error);
        res.status(500).json({ message: "Failed to fetch daily attendance" });
    } finally {
        if (connection) connection.release();
    }
};

const saveAttendance = async (req, res) => {
    const { batch_id, attendance_date, records } = req.body;
    if (!batch_id || !attendance_date || !isValidDate(attendance_date)) {
        return res.status(400).json({ message: "Valid batch_id and attendance_date are required" });
    }
    if (!Array.isArray(records) || records.length === 0) {
        return res.status(400).json({ message: "Attendance records are required" });
    }

    const allowedStatuses = ["Present", "Absent", "Late", "On Leave"];
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        if (!(await ensureBatchAccess(connection, req.user, batch_id, attendance_date))) {
            await connection.rollback();
            return res.status(403).json({ message: "You do not have access to this batch" });
        }

        const today = getLocalToday();
        if (attendance_date > today) {
            await connection.rollback();
            return res.status(400).json({ message: "Cannot mark attendance for future dates" });
        }

        const [batches] = await connection.execute(
            "SELECT batch_id, status, start_date, end_date FROM batches WHERE batch_id = ?",
            [batch_id]
        );
        if (batches.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Batch not found" });
        }
        const batch = batches[0];
        if (batch.status !== "Active") {
            await connection.rollback();
            return res.status(400).json({ message: "Attendance can only be marked for active batches" });
        }
        const batchStart = toDateOnly(batch.start_date);
        const batchEnd = batch.end_date ? toDateOnly(batch.end_date) : null;
        if (attendance_date < batchStart || (batchEnd && attendance_date > batchEnd)) {
            await connection.rollback();
            return res.status(400).json({
                message: "Attendance date falls outside the batch schedule"
            });
        }

        const [holidays] = await connection.execute(
            "SELECT holiday_name FROM holidays WHERE holiday_date = ?",
            [attendance_date]
        );
        if (holidays.length > 0) {
            await connection.rollback();
            return res.status(400).json({
                message: `Cannot mark attendance on holiday: ${holidays[0].holiday_name}`
            });
        }

        let insertedCount = 0;
        for (const record of records) {
            if (!record.learner_id || !allowedStatuses.includes(record.status)) {
                await connection.rollback();
                return res.status(400).json({ message: "Each record needs a learner_id and valid status" });
            }

            const [assigned] = await connection.execute(
                `SELECT lb.assignment_id
                 FROM learner_batches lb
                 JOIN learners l ON lb.learner_id = l.learner_id
                 JOIN users u ON l.user_id = u.user_id
                 WHERE lb.learner_id = ? AND lb.batch_id = ?
                   AND lb.assigned_from <= ? AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
                   AND u.is_active = 1`,
                [record.learner_id, batch_id, attendance_date, attendance_date]
            );
            if (assigned.length === 0) {
                await connection.rollback();
                return res.status(400).json({
                    message: `Learner ${record.learner_id} is not active in this batch on the selected date`
                });
            }

            const [approvedLeave] = await connection.execute(
                `SELECT leave_id FROM leave_applications
                 WHERE learner_id = ? AND status = 'Approved'
                   AND from_date <= ? AND to_date >= ?`,
                [record.learner_id, attendance_date, attendance_date]
            );

            if (approvedLeave.length === 0 && record.status === "On Leave") {
                await connection.rollback();
                return res.status(400).json({
                    message: `Learner ${record.learner_id} has no approved leave for ${attendance_date}`
                });
            }
            const status = approvedLeave.length > 0 ? "On Leave" : record.status;
            const [duplicate] = await connection.execute(
                `SELECT attendance_id, status FROM attendance
                 WHERE learner_id = ? AND batch_id = ? AND attendance_date = ?`,
                [record.learner_id, batch_id, attendance_date]
            );
            if (duplicate.length > 0) {
                // Approved leave pre-populates 'On Leave' rows; skip them safely instead of failing the batch save
                if (duplicate[0].status === "On Leave" && approvedLeave.length > 0) {
                    continue;
                }
                await connection.rollback();
                return res.status(409).json({
                    message: `Attendance already exists for learner ${record.learner_id} on ${attendance_date}`
                });
            }

            await connection.execute(
                `INSERT INTO attendance
                 (learner_id, batch_id, attendance_date, status, marked_by, remarks)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [record.learner_id, batch_id, attendance_date, status, req.user.user_id, record.remarks || null]
            );
            insertedCount++;
        }

        await connection.commit();
        res.status(201).json({
            message: insertedCount > 0
                ? "Attendance saved successfully"
                : "All learners already had approved leave recorded for this date"
        });
    } catch (error) {
        if (connection) await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Attendance already exists for this learner, batch and date"
            });
        }
        console.error("Save Attendance Error:", error);
        res.status(500).json({ message: "Failed to save attendance" });
    } finally {
        if (connection) connection.release();
    }
};

const correctAttendance = async (req, res) => {
    const { id } = req.params;
    const { status, remarks } = req.body;
    const allowedStatuses = ["Present", "Absent", "Late", "On Leave"];
    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid attendance status" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [records] = await connection.execute(
            `SELECT attendance_id, learner_id, batch_id, attendance_date, status, remarks
             FROM attendance WHERE attendance_id = ? FOR UPDATE`,
            [id]
        );
        if (records.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Attendance record not found" });
        }

        const record = records[0];
        const attendanceDate = toDateOnly(record.attendance_date);

        if (!(await ensureBatchAccess(connection, req.user, record.batch_id, attendanceDate))) {
            await connection.rollback();
            return res.status(403).json({ message: "You do not have access to this attendance record" });
        }

        const [approvedLeave] = await connection.execute(
            `SELECT leave_id FROM leave_applications
             WHERE learner_id = ? AND status = 'Approved'
               AND from_date <= ? AND to_date >= ?`,
            [record.learner_id, attendanceDate, attendanceDate]
        );

        if (req.user.role === "trainer") {
            // BRD Sec 4.4: Trainers cannot overwrite approved leave status without admin authorization
            if (record.status === "On Leave" || approvedLeave.length > 0) {
                await connection.rollback();
                return res.status(403).json({
                    message: "Approved leave attendance cannot be overwritten by a trainer. Contact an administrator."
                });
            }

            // BRD Sec 4.4: Trainer edits are restricted to the configured correction window
            const windowDays = await getNumericSetting(
                connection,
                "attendance_correction_window_days",
                7
            );
            const ageDays = daysBetweenDates(attendanceDate, getLocalToday());
            if (ageDays > windowDays) {
                await connection.rollback();
                return res.status(403).json({
                    message: `Attendance correction window (${windowDays} day(s)) has expired for ${attendanceDate}`
                });
            }
        }

        if (approvedLeave.length === 0 && status === "On Leave" && record.status !== "On Leave") {
            await connection.rollback();
            return res.status(400).json({
                message: `Learner ${record.learner_id} has no approved leave for ${attendanceDate}`
            });
        }

        const normalizedRemarks = remarks ? String(remarks).trim() : null;
        if (record.status === status && (record.remarks || null) === normalizedRemarks) {
            await connection.rollback();
            return res.status(400).json({ message: "New status or remarks must differ from existing values" });
        }

        await connection.execute(
            "UPDATE attendance SET status = ?, remarks = ? WHERE attendance_id = ?",
            [status, normalizedRemarks, id]
        );
        await connection.execute(
            `INSERT INTO attendance_audit_logs
             (attendance_id, changed_by, old_status, new_status)
             VALUES (?, ?, ?, ?)`,
            [id, req.user.user_id, record.status, status]
        );

        await connection.commit();
        res.status(200).json({ message: "Attendance corrected successfully" });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Correct Attendance Error:", error);
        res.status(500).json({ message: "Failed to correct attendance" });
    } finally {
        if (connection) connection.release();
    }
};

const getAttendanceHistory = async (req, res) => {
    const { batch_id, learner_id, date, month } = req.query;
    if (date && !isValidDate(date)) {
        return res.status(400).json({ message: "Invalid date format" });
    }
    if (month && !/^\d{4}-\d{2}$/.test(month)) {
        return res.status(400).json({ message: "Month must be in YYYY-MM format" });
    }

    const clauses = [];
    const params = [];

    if (batch_id) {
        clauses.push("a.batch_id = ?");
        params.push(batch_id);
    }
    if (learner_id) {
        clauses.push("a.learner_id = ?");
        params.push(learner_id);
    }
    if (date) {
        clauses.push("a.attendance_date = ?");
        params.push(date);
    }
    if (month) {
        clauses.push("DATE_FORMAT(a.attendance_date, '%Y-%m') = ?");
        params.push(month);
    }

    if (req.user.role === "trainer") {
        try {
            const [trainers] = await db.execute(
                "SELECT trainer_id FROM trainers WHERE user_id = ?",
                [req.user.user_id]
            );
            if (trainers.length === 0) {
                return res.status(404).json({ message: "Trainer profile not found" });
            }
            clauses.push(`EXISTS (
                SELECT 1 FROM trainer_batches tb
                WHERE tb.trainer_id = ?
                  AND tb.batch_id = a.batch_id
                  AND tb.assigned_from <= a.attendance_date
                  AND (tb.assigned_to IS NULL OR tb.assigned_to >= a.attendance_date)
            )`);
            params.push(trainers[0].trainer_id);
        } catch (error) {
            console.error("Trainer Attendance History Error:", error);
            return res.status(500).json({ message: "Failed to verify trainer access" });
        }
    } else if (req.user.role === "learner") {
        const [learners] = await db.execute(
            "SELECT learner_id FROM learners WHERE user_id = ?",
            [req.user.user_id]
        );
        if (learners.length === 0) {
            return res.status(404).json({ message: "Learner profile not found" });
        }
        if (learner_id && Number(learner_id) !== Number(learners[0].learner_id)) {
            return res.status(403).json({ message: "You can only view your own attendance" });
        }
        clauses.push("a.learner_id = ?");
        params.push(learners[0].learner_id);
    }

    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    try {
        const [history] = await db.execute(
            `SELECT a.*, l.full_name, b.batch_name, b.course_name,
                    u.email AS marked_by_email
             FROM attendance a
             JOIN learners l ON a.learner_id = l.learner_id
             JOIN batches b ON a.batch_id = b.batch_id
             LEFT JOIN users u ON a.marked_by = u.user_id
             ${where}
             ORDER BY a.attendance_date DESC, l.full_name`,
            params
        );
        res.status(200).json({ message: "Attendance history fetched successfully", history });
    } catch (error) {
        console.error("Get Attendance History Error:", error);
        res.status(500).json({ message: "Failed to fetch attendance history" });
    }
};

const getAttendanceAuditLogs = async (req, res) => {
    const { batch_id } = req.query;
    const clauses = [];
    const params = [];

    if (batch_id) {
        clauses.push("a.batch_id = ?");
        params.push(batch_id);
    }
    if (req.user.role === "trainer") {
        clauses.push(`EXISTS (
            SELECT 1 FROM trainer_batches tb
            JOIN trainers t ON tb.trainer_id = t.trainer_id
            WHERE t.user_id = ?
              AND tb.batch_id = a.batch_id
              AND tb.assigned_from <= a.attendance_date
              AND (tb.assigned_to IS NULL OR tb.assigned_to >= a.attendance_date)
        )`);
        params.push(req.user.user_id);
    }

    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    try {
        const [logs] = await db.execute(
            `SELECT aal.log_id, aal.attendance_id, aal.old_status, aal.new_status, aal.changed_at,
                    a.attendance_date, a.remarks,
                    l.learner_id, l.full_name AS learner_name,
                    b.batch_id, b.batch_name,
                    u.email AS changed_by_email, u.role AS changed_by_role
             FROM attendance_audit_logs aal
             JOIN attendance a ON aal.attendance_id = a.attendance_id
             JOIN learners l ON a.learner_id = l.learner_id
             JOIN batches b ON a.batch_id = b.batch_id
             JOIN users u ON aal.changed_by = u.user_id
             ${where}
             ORDER BY aal.changed_at DESC, aal.log_id DESC
             LIMIT 100`,
            params
        );
        res.status(200).json({ message: "Audit logs fetched successfully", logs });
    } catch (error) {
        console.error("Get Audit Logs Error:", error);
        res.status(500).json({ message: "Failed to fetch attendance audit logs" });
    }
};

module.exports = {
    getMyBatches,
    getBatchRoster,
    getDailyAttendance,
    saveAttendance,
    correctAttendance,
    getAttendanceHistory,
    getAttendanceAuditLogs
};
