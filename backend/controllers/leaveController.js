const fs = require("fs");
const path = require("path");
const db = require("../config/db");
const { getSetting } = require("./settingsController");
const { isValidDate, toDateOnly, getLocalToday } = require("../utils/dateUtils");

const cleanupUploadedFile = (file) => {
    if (!file?.path) return;
    try {
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    } catch (cleanupError) {
        console.error("Cleanup Uploaded File Error:", cleanupError);
    }
};

const getLearnerId = async (connection, userId) => {
    const [rows] = await connection.execute(
        "SELECT learner_id FROM learners WHERE user_id = ?",
        [userId]
    );
    return rows.length ? rows[0].learner_id : null;
};

const applyLeave = async (req, res) => {
    const { leave_type, from_date, to_date, reason } = req.body;
    const allowedTypes = ["Full Day", "Half Day"];
    const trimmedReason = String(reason || "").trim();

    if (!allowedTypes.includes(leave_type) || !isValidDate(from_date) ||
        !isValidDate(to_date) || !trimmedReason) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
            message: "Leave type, valid dates and reason are required"
        });
    }
    if (to_date < from_date) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({ message: "End date cannot be before start date" });
    }
    if (leave_type === "Half Day" && from_date !== to_date) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({ message: "Half-day leave can only be applied for a single date" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [learnerRows] = await connection.execute(
            `SELECT l.learner_id, l.full_name, u.is_active
             FROM learners l
             JOIN users u ON l.user_id = u.user_id
             WHERE l.user_id = ?
             FOR UPDATE`,
            [req.user.user_id]
        );
        if (learnerRows.length === 0) {
            await connection.rollback();
            cleanupUploadedFile(req.file);
            return res.status(404).json({ message: "Learner profile not found" });
        }
        if (!learnerRows[0].is_active) {
            await connection.rollback();
            cleanupUploadedFile(req.file);
            return res.status(403).json({ message: "Inactive learners cannot apply for leave" });
        }

        const learnerId = learnerRows[0].learner_id;
        const learnerName = learnerRows[0].full_name;

        const allowPastLeave = await getSetting(
            connection,
            "allow_past_leave_applications",
            true
        );
        if (!allowPastLeave && from_date < getLocalToday()) {
            await connection.rollback();
            cleanupUploadedFile(req.file);
            return res.status(400).json({
                message: "Leave applications for past dates are not allowed"
            });
        }

        const [assignedBatches] = await connection.execute(
            `SELECT DISTINCT lb.batch_id
             FROM learner_batches lb
             WHERE lb.learner_id = ?
               AND lb.assigned_from <= ?
               AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)`,
            [learnerId, to_date, from_date]
        );
        if (assignedBatches.length === 0) {
            await connection.rollback();
            cleanupUploadedFile(req.file);
            return res.status(400).json({
                message: "You are not assigned to an active batch for the selected leave dates"
            });
        }

        const [overlap] = await connection.execute(
            `SELECT leave_id, status FROM leave_applications
             WHERE learner_id = ? AND status IN ('Approved', 'Pending')
               AND from_date <= ? AND to_date >= ?`,
            [learnerId, to_date, from_date]
        );
        if (overlap.length > 0) {
            await connection.rollback();
            cleanupUploadedFile(req.file);
            return res.status(409).json({
                message: overlap[0].status === "Approved"
                    ? "Approved leave already exists in the selected date range"
                    : "A pending leave application already overlaps the selected date range"
            });
        }

        const supportingDocument = req.file ? req.file.filename : null;
        const [result] = await connection.execute(
            `INSERT INTO leave_applications
             (learner_id, leave_type, from_date, to_date, reason,
              supporting_document, status)
             VALUES (?, ?, ?, ?, ?, ?, 'Pending')`,
            [learnerId, leave_type, from_date, to_date, trimmedReason, supportingDocument]
        );

        // Notify assigned trainers and active administrators of incoming leave request
        const [trainerUsers] = await connection.execute(
            `SELECT DISTINCT t.user_id
             FROM learner_batches lb
             JOIN trainer_batches tb ON lb.batch_id = tb.batch_id
             JOIN trainers t ON tb.trainer_id = t.trainer_id
             JOIN users u ON t.user_id = u.user_id
             WHERE lb.learner_id = ?
               AND u.is_active = 1
               AND lb.assigned_from <= ? AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
               AND tb.assigned_from <= ? AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)`,
            [learnerId, to_date, from_date, to_date, from_date]
        );
        const [adminUsers] = await connection.execute(
            "SELECT user_id FROM users WHERE role = 'admin' AND is_active = 1"
        );
        const recipientIds = new Set([
            ...trainerUsers.map((row) => row.user_id),
            ...adminUsers.map((row) => row.user_id)
        ]);
        const dateSummary = from_date === to_date ? from_date : `${from_date} to ${to_date}`;
        for (const recipientId of recipientIds) {
            await connection.execute(
                "INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, 0)",
                [recipientId, `New ${leave_type.toLowerCase()} leave request from ${learnerName} (${dateSummary}).`]
            );
        }

        await connection.commit();
        res.status(201).json({
            message: "Leave application submitted successfully",
            leave_id: result.insertId
        });
    } catch (error) {
        if (connection) await connection.rollback();
        cleanupUploadedFile(req.file);
        console.error("Apply Leave Error:", error);
        res.status(500).json({ message: "Failed to submit leave application" });
    } finally {
        if (connection) connection.release();
    }
};

const getMyLeaves = async (req, res) => {
    try {
        const [learners] = await db.execute(
            "SELECT learner_id FROM learners WHERE user_id = ?",
            [req.user.user_id]
        );
        if (learners.length === 0) {
            return res.status(404).json({ message: "Learner profile not found" });
        }

        const [leaves] = await db.execute(
            `SELECT la.*, l.full_name,
                    (SELECT approval.remarks
                     FROM leave_approvals approval
                     WHERE approval.leave_id = la.leave_id
                     ORDER BY approval.decision_date DESC, approval.approval_id DESC
                     LIMIT 1) AS remarks
             FROM leave_applications la
             JOIN learners l ON la.learner_id = l.learner_id
             WHERE la.learner_id = ?
             ORDER BY la.submission_date DESC, la.leave_id DESC`,
            [learners[0].learner_id]
        );
        res.status(200).json({ message: "Leave applications fetched successfully", leaves });
    } catch (error) {
        console.error("Get My Leaves Error:", error);
        res.status(500).json({ message: "Failed to fetch leave applications" });
    }
};

const cancelLeave = async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const learnerId = await getLearnerId(connection, req.user.user_id);
        if (!learnerId) {
            await connection.rollback();
            return res.status(404).json({ message: "Learner profile not found" });
        }

        const [result] = await connection.execute(
            `UPDATE leave_applications
             SET status = 'Cancelled'
             WHERE leave_id = ? AND learner_id = ? AND status = 'Pending'`,
            [id, learnerId]
        );
        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(409).json({
                message: "Only pending applications belonging to you can be cancelled"
            });
        }

        await connection.commit();
        res.status(200).json({ message: "Leave application cancelled successfully" });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Cancel Leave Error:", error);
        res.status(500).json({ message: "Failed to cancel leave application" });
    } finally {
        if (connection) connection.release();
    }
};

const getLeaves = async (req, res) => {
    const { status, learner_id, batch_id, from_date, to_date } = req.query;
    if (status && !["Pending", "Approved", "Rejected", "Cancelled"].includes(status)) {
        return res.status(400).json({ message: "Invalid leave status filter" });
    }
    if ((from_date && !isValidDate(from_date)) || (to_date && !isValidDate(to_date))) {
        return res.status(400).json({ message: "Filter dates must use YYYY-MM-DD format" });
    }
    const clauses = [];
    const params = [];

    if (status) {
        clauses.push("la.status = ?");
        params.push(status);
    }
    if (learner_id) {
        clauses.push("la.learner_id = ?");
        params.push(learner_id);
    }
    if (from_date) {
        clauses.push("la.to_date >= ?");
        params.push(from_date);
    }
    if (to_date) {
        clauses.push("la.from_date <= ?");
        params.push(to_date);
    }
    if (batch_id) {
        clauses.push(`la.learner_id IN (
            SELECT learner_id FROM learner_batches WHERE batch_id = ?
        )`);
        params.push(batch_id);
    }

    if (req.user.role === "trainer") {
        clauses.push(`la.learner_id IN (
            SELECT lb.learner_id
            FROM learner_batches lb
            JOIN trainer_batches tb ON lb.batch_id = tb.batch_id
            JOIN trainers t ON tb.trainer_id = t.trainer_id
            WHERE t.user_id = ?
              AND lb.assigned_from <= la.to_date
              AND (lb.assigned_to IS NULL OR lb.assigned_to >= la.from_date)
              AND tb.assigned_from <= la.to_date
              AND (tb.assigned_to IS NULL OR tb.assigned_to >= la.from_date)
        )`);
        params.push(req.user.user_id);
    }

    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    try {
        const [leaves] = await db.execute(
            `SELECT la.*, l.full_name, u.email,
                    (SELECT approval.remarks
                     FROM leave_approvals approval
                     WHERE approval.leave_id = la.leave_id
                     ORDER BY approval.decision_date DESC, approval.approval_id DESC
                     LIMIT 1) AS remarks,
                    b.batch_id, b.batch_name
             FROM leave_applications la
             JOIN learners l ON la.learner_id = l.learner_id
             JOIN users u ON l.user_id = u.user_id
             LEFT JOIN learner_batches lb
               ON lb.learner_id = l.learner_id AND lb.assigned_to IS NULL
             LEFT JOIN batches b ON lb.batch_id = b.batch_id
             ${where}
             ORDER BY la.submission_date DESC, la.leave_id DESC`,
            params
        );
        res.status(200).json({ message: "Leave applications fetched successfully", leaves });
    } catch (error) {
        console.error("Get Leaves Error:", error);
        res.status(500).json({ message: "Failed to fetch leave applications" });
    }
};

const addLeaveAttendance = async (connection, learnerId, fromDate, toDate, approvedBy) => {
    let cursor = new Date(`${toDateOnly(fromDate)}T00:00:00Z`);
    const end = new Date(`${toDateOnly(toDate)}T00:00:00Z`);

    while (cursor <= end) {
        const date = cursor.toISOString().slice(0, 10);
        const [holiday] = await connection.execute(
            "SELECT holiday_id FROM holidays WHERE holiday_date = ?",
            [date]
        );
        if (holiday.length > 0) {
            cursor.setUTCDate(cursor.getUTCDate() + 1);
            continue;
        }
        const [assignments] = await connection.execute(
            `SELECT lb.batch_id
             FROM learner_batches lb
             WHERE lb.learner_id = ?
               AND lb.assigned_from <= ?
               AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)`,
            [learnerId, date, date]
        );

        for (const assignment of assignments) {
            const [existing] = await connection.execute(
                `SELECT attendance_id, status FROM attendance
                 WHERE learner_id = ? AND batch_id = ? AND attendance_date = ?
                 FOR UPDATE`,
                [learnerId, assignment.batch_id, date]
            );
            if (existing.length === 0) {
                await connection.execute(
                    `INSERT INTO attendance
                     (learner_id, batch_id, attendance_date, status, marked_by)
                     VALUES (?, ?, ?, 'On Leave', ?)`,
                    [learnerId, assignment.batch_id, date, approvedBy]
                );
                continue;
            }
            if (existing[0].status === "On Leave") continue;

            await connection.execute(
                "UPDATE attendance SET status = 'On Leave' WHERE attendance_id = ?",
                [existing[0].attendance_id]
            );
            await connection.execute(
                `INSERT INTO attendance_audit_logs
                 (attendance_id, changed_by, old_status, new_status)
                 VALUES (?, ?, ?, 'On Leave')`,
                [existing[0].attendance_id, approvedBy, existing[0].status]
            );
        }
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
};

const decideLeave = async (req, res) => {
    const { id } = req.params;
    const { decision, remarks } = req.body;
    if (!["Approved", "Rejected"].includes(decision)) {
        return res.status(400).json({ message: "Decision must be Approved or Rejected" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [leaves] = await connection.execute(
            `SELECT la.*, l.user_id
             FROM leave_applications la
             JOIN learners l ON la.learner_id = l.learner_id
             WHERE la.leave_id = ? FOR UPDATE`,
            [id]
        );
        if (leaves.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Leave application not found" });
        }
        await connection.execute(
            "SELECT learner_id FROM learners WHERE learner_id = ? FOR UPDATE",
            [leaves[0].learner_id]
        );
        if (leaves[0].status !== "Pending") {
            await connection.rollback();
            return res.status(409).json({ message: "Only pending applications can be decided" });
        }
        if (req.user.role === "trainer" &&
            !(await getSetting(connection, "trainer_leave_approval_enabled", true))) {
            await connection.rollback();
            return res.status(403).json({
                message: "Trainer leave approval is disabled by the administrator"
            });
        }

        if (req.user.role === "trainer") {
            const [assigned] = await connection.execute(
                `SELECT 1
                 FROM learner_batches lb
                 JOIN trainer_batches tb ON lb.batch_id = tb.batch_id
                 JOIN trainers t ON tb.trainer_id = t.trainer_id
                 WHERE lb.learner_id = ? AND t.user_id = ?
                   AND lb.assigned_from <= ? AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
                   AND tb.assigned_from <= ? AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
                 LIMIT 1`,
                [
                    leaves[0].learner_id, req.user.user_id,
                    leaves[0].to_date, leaves[0].from_date,
                    leaves[0].to_date, leaves[0].from_date
                ]
            );
            if (assigned.length === 0) {
                await connection.rollback();
                return res.status(403).json({ message: "Leave does not belong to an assigned batch" });
            }
        }

        if (decision === "Approved") {
            const [overlap] = await connection.execute(
                `SELECT leave_id FROM leave_applications
                 WHERE learner_id = ? AND leave_id != ? AND status = 'Approved'
                   AND from_date <= ? AND to_date >= ?`,
                [leaves[0].learner_id, id, leaves[0].to_date, leaves[0].from_date]
            );
            if (overlap.length > 0) {
                await connection.rollback();
                return res.status(409).json({ message: "Approved leave overlaps another application" });
            }
        }

        await connection.execute(
            "UPDATE leave_applications SET status = ? WHERE leave_id = ?",
            [decision, id]
        );
        await connection.execute(
            `INSERT INTO leave_approvals
             (leave_id, approved_by, decision, remarks)
             VALUES (?, ?, ?, ?)`,
            [id, req.user.user_id, decision, remarks || null]
        );

        if (decision === "Approved") {
            await addLeaveAttendance(
                connection,
                leaves[0].learner_id,
                leaves[0].from_date,
                leaves[0].to_date,
                req.user.user_id
            );
        }

        await connection.execute(
            `INSERT INTO notifications (user_id, message, is_read)
             VALUES (?, ?, 0)`,
            [leaves[0].user_id,
                `Your leave application has been ${decision.toLowerCase()}.`]
        );

        await connection.commit();
        res.status(200).json({ message: `Leave application ${decision.toLowerCase()} successfully` });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Decide Leave Error:", error);
        res.status(500).json({ message: "Failed to decide leave application" });
    } finally {
        if (connection) connection.release();
    }
};

const getNotifications = async (req, res) => {
    try {
        const [notifications] = await db.execute(
            `SELECT * FROM notifications
             WHERE user_id = ?
             ORDER BY created_at DESC, notification_id DESC`,
            [req.user.user_id]
        );
        res.status(200).json({ message: "Notifications fetched successfully", notifications });
    } catch (error) {
        console.error("Get Notifications Error:", error);
        res.status(500).json({ message: "Failed to fetch notifications" });
    }
};

const markNotificationRead = async (req, res) => {
    try {
        const [result] = await db.execute(
            `UPDATE notifications SET is_read = 1
             WHERE notification_id = ? AND user_id = ?`,
            [req.params.id, req.user.user_id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Notification not found" });
        }
        res.status(200).json({ message: "Notification marked as read" });
    } catch (error) {
        console.error("Mark Notification Read Error:", error);
        res.status(500).json({ message: "Failed to update notification" });
    }
};

const markAllNotificationsRead = async (req, res) => {
    try {
        await db.execute(
            `UPDATE notifications SET is_read = 1
             WHERE user_id = ? AND is_read = 0`,
            [req.user.user_id]
        );
        res.status(200).json({ message: "All notifications marked as read" });
    } catch (error) {
        console.error("Mark All Notifications Read Error:", error);
        res.status(500).json({ message: "Failed to update notifications" });
    }
};

const downloadLeaveDocument = async (req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT la.supporting_document, la.learner_id, la.from_date, la.to_date, l.user_id
             FROM leave_applications la
             JOIN learners l ON la.learner_id = l.learner_id
             WHERE la.leave_id = ?`,
            [req.params.id]
        );
        if (rows.length === 0 || !rows[0].supporting_document) {
            return res.status(404).json({ message: "Supporting document not found" });
        }

        const row = rows[0];
        let authorized = req.user.role === "admin";
        if (req.user.role === "learner") authorized = row.user_id === req.user.user_id;
        if (req.user.role === "trainer") {
            const [assignment] = await db.execute(
                `SELECT 1
                 FROM learner_batches lb
                 JOIN trainer_batches tb ON lb.batch_id = tb.batch_id
                 JOIN trainers t ON tb.trainer_id = t.trainer_id
                 WHERE lb.learner_id = ? AND t.user_id = ?
                   AND lb.assigned_from <= ? AND (lb.assigned_to IS NULL OR lb.assigned_to >= ?)
                   AND tb.assigned_from <= ? AND (tb.assigned_to IS NULL OR tb.assigned_to >= ?)
                 LIMIT 1`,
                [row.learner_id, req.user.user_id, row.to_date, row.from_date, row.to_date, row.from_date]
            );
            authorized = assignment.length > 0;
        }
        if (!authorized) {
            return res.status(403).json({ message: "You do not have access to this document" });
        }

        const safeFileName = path.basename(row.supporting_document);
        const filePath = path.join(__dirname, "..", "uploads", safeFileName);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: "Supporting document file not found" });
        }
        res.download(filePath, safeFileName);
    } catch (error) {
        console.error("Download Leave Document Error:", error);
        res.status(500).json({ message: "Failed to download supporting document" });
    }
};

module.exports = {
    applyLeave,
    getMyLeaves,
    cancelLeave,
    getLeaves,
    decideLeave,
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    downloadLeaveDocument
};
