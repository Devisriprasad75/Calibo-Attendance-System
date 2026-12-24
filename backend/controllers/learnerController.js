
const db = require("../config/db");
const bcrypt = require("bcryptjs");
const { isValidDate, isPositiveId, toDateOnly } = require("../utils/dateUtils");
const { isValidEmail } = require("../utils/validationUtils");
const { parseCsv } = require("../utils/csvUtils");

// ==========================================
// 1. Get all learners
// ==========================================
const getLearners = async (req, res) => {
    try {
        const [learners] = await db.execute(
            `SELECT
                l.learner_id,
                u.user_id,
                l.full_name,
                u.email,
                l.mobile,
                l.joining_date,
                u.is_active,
                b.batch_id,
                b.batch_name,
                b.course_name
            FROM learners l
            JOIN users u ON l.user_id = u.user_id
            LEFT JOIN learner_batches lb
                ON l.learner_id = lb.learner_id
                AND lb.assigned_to IS NULL
            LEFT JOIN batches b ON lb.batch_id = b.batch_id
            ORDER BY l.learner_id DESC`
        );

        res.status(200).json({
            message: "Learners fetched successfully",
            learners
        });

    } catch (error) {
        console.error("Get Learners Error:", error);
        res.status(500).json({
            message: "Failed to fetch learners"
        });
    }
};


// ==========================================
// 2. Register new learner
// ==========================================
const registerLearner = async (req, res) => {
    const { full_name, email, mobile, password, joining_date } = req.body;

    if (!full_name || !email || !mobile || !password || !joining_date) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    if (!isValidEmail(email)) {
        return res.status(400).json({
            message: "Please provide a valid email address"
        });
    }

    if (!isValidDate(joining_date)) {
        return res.status(400).json({
            message: "Joining date must be in YYYY-MM-DD format"
        });
    }

    if (password.length < 8) {
        return res.status(400).json({
            message: "Password must be at least 8 characters"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [existingUsers] = await connection.execute(
            "SELECT user_id FROM users WHERE email = ?",
            [email]
        );

        if (existingUsers.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const [userResult] = await connection.execute(
            `INSERT INTO users (email, password_hash, role)
             VALUES (?, ?, 'learner')`,
            [email, passwordHash]
        );

        const [learnerResult] = await connection.execute(
            `INSERT INTO learners
             (user_id, full_name, mobile, joining_date)
             VALUES (?, ?, ?, ?)`,
            [userResult.insertId, full_name, mobile, joining_date]
        );

        await connection.commit();

        res.status(201).json({
            message: "Learner registered successfully",
            learner_id: learnerResult.insertId,
            user_id: userResult.insertId
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Register Learner Error:", error);
        res.status(500).json({
            message: "Failed to register learner"
        });

    } finally {
        if (connection) connection.release();
    }
};


// ==========================================
// 3. Assign learner to a batch
// ==========================================
const assignLearnerToBatch = async (req, res) => {
    const { learner_id, batch_id, assigned_from } = req.body;

    if (!learner_id || !batch_id || !assigned_from) {
        return res.status(400).json({
            message: "Learner ID, Batch ID and Assigned From date are required"
        });
    }
    if (!isValidDate(assigned_from)) {
        return res.status(400).json({
            message: "Assigned From date must be in YYYY-MM-DD format"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [learners] = await connection.execute(
            `SELECT l.learner_id, u.is_active
             FROM learners l
             JOIN users u ON l.user_id = u.user_id
             WHERE l.learner_id = ?
             FOR UPDATE`,
            [learner_id]
        );

        if (learners.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: "Learner not found"
            });
        }
        if (!learners[0].is_active) {
            await connection.rollback();
            return res.status(400).json({
                message: "Cannot assign an inactive learner to a batch"
            });
        }

        const [batches] = await connection.execute(
            `SELECT batch_id
             FROM batches
             WHERE batch_id = ?
             AND status = 'Active'`,
            [batch_id]
        );

        if (batches.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: "Active batch not found"
            });
        }

        const [assignments] = await connection.execute(
            `SELECT assignment_id
             FROM learner_batches
             WHERE learner_id = ?
             AND assigned_to IS NULL`,
            [learner_id]
        );

        if (assignments.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                message: "Learner is already assigned to a batch"
            });
        }

        await connection.execute(
            `INSERT INTO learner_batches
             (learner_id, batch_id, assigned_from)
             VALUES (?, ?, ?)`,
            [learner_id, batch_id, assigned_from]
        );

        await connection.commit();

        res.status(201).json({
            message: "Learner assigned to batch successfully"
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Assign Learner Error:", error);
        res.status(500).json({
            message: "Failed to assign learner to batch"
        });

    } finally {
        if (connection) connection.release();
    }
};


// ==========================================
// 4. Update learner details
// ==========================================
const updateLearner = async (req, res) => {
    const { id } = req.params;
    const { full_name, email, mobile, joining_date } = req.body;

    if (!full_name || !email || !mobile || !joining_date) {
        return res.status(400).json({
            message: "All fields are required"
        });
    }

    if (!isValidEmail(email)) {
        return res.status(400).json({
            message: "Please provide a valid email address"
        });
    }

    if (!isValidDate(joining_date)) {
        return res.status(400).json({
            message: "Joining date must be in YYYY-MM-DD format"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [learners] = await connection.execute(
            `SELECT user_id
             FROM learners
             WHERE learner_id = ?`,
            [id]
        );

        if (learners.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: "Learner not found"
            });
        }

        const userId = learners[0].user_id;

        const [existingUsers] = await connection.execute(
            `SELECT user_id
             FROM users
             WHERE email = ?
             AND user_id != ?`,
            [email, userId]
        );

        if (existingUsers.length > 0) {
            await connection.rollback();
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        await connection.execute(
            "UPDATE users SET email = ? WHERE user_id = ?",
            [email, userId]
        );

        await connection.execute(
            `UPDATE learners
             SET full_name = ?,
                 mobile = ?,
                 joining_date = ?
             WHERE learner_id = ?`,
            [full_name, mobile, joining_date, id]
        );

        await connection.commit();

        res.status(200).json({
            message: "Learner updated successfully"
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Update Learner Error:", error);
        res.status(500).json({
            message: "Failed to update learner"
        });

    } finally {
        if (connection) connection.release();
    }
};


// ==========================================
// 5. Activate / Deactivate learner account
// ==========================================
const updateLearnerStatus = async (req, res) => {
    const learnerId = req.params.id;
    const { is_active } = req.body;

    try {
        if (typeof is_active !== "boolean") {
            return res.status(400).json({
                message: "is_active must be true or false"
            });
        }

        const [learners] = await db.execute(
            `SELECT user_id
             FROM learners
             WHERE learner_id = ?`,
            [learnerId]
        );

        if (learners.length === 0) {
            return res.status(404).json({
                message: "Learner not found"
            });
        }

        await db.execute(
            "UPDATE users SET is_active = ? WHERE user_id = ?",
            [is_active, learners[0].user_id]
        );

        res.status(200).json({
            message: is_active
                ? "Learner account activated successfully"
                : "Learner account deactivated successfully"
        });

    } catch (error) {
        console.error("Update Learner Status Error:", error);

        res.status(500).json({
            message: "Failed to update learner status"
        });
    }
};


// ==========================================
// 6. Transfer learner between batches
// ==========================================
const transferLearner = async (req, res) => {
    const { learner_id, new_batch_id, assigned_from } = req.body;

    if (!learner_id || !new_batch_id || !assigned_from) {
        return res.status(400).json({
            message: "Learner ID, new batch ID and assigned date are required"
        });
    }

    // Validate date format
    if (
        typeof assigned_from !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(assigned_from)
    ) {
        return res.status(400).json({
            message: "Date must be in YYYY-MM-DD format"
        });
    }

    const date = new Date(`${assigned_from}T00:00:00Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== assigned_from
    ) {
        return res.status(400).json({
            message: "Please provide a valid transfer date"
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // Check learner and lock its record
        const [learners] = await connection.execute(
            `SELECT learner_id
             FROM learners
             WHERE learner_id = ?
             FOR UPDATE`,
            [learner_id]
        );

        if (learners.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: "Learner not found"
            });
        }

        // Check whether new batch exists and is active
        const [batches] = await connection.execute(
            `SELECT batch_id
             FROM batches
             WHERE batch_id = ?
             AND status = 'Active'`,
            [new_batch_id]
        );

        if (batches.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: "Active batch not found"
            });
        }

        // Get current active batch assignment
        const [assignments] = await connection.execute(
            `SELECT
                assignment_id,
                batch_id,
                DATE_FORMAT(assigned_from, '%Y-%m-%d') AS assigned_from
             FROM learner_batches
             WHERE learner_id = ?
             AND assigned_to IS NULL
             FOR UPDATE`,
            [learner_id]
        );

        if (assignments.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                message: "Learner has no active batch assignment"
            });
        }

        const currentAssignment = assignments[0];

        // Prevent transfer to the same batch
        if (Number(currentAssignment.batch_id) === Number(new_batch_id)) {
            await connection.rollback();
            return res.status(409).json({
                message: "Learner is already assigned to this batch"
            });
        }

        // Transfer date must be after current assignment start date
        if (assigned_from <= currentAssignment.assigned_from) {
            await connection.rollback();
            return res.status(400).json({
                message: "Transfer date must be after the current batch start date"
            });
        }

        // Close old batch assignment one day before transfer
        await connection.execute(
            `UPDATE learner_batches
             SET assigned_to = DATE_SUB(?, INTERVAL 1 DAY)
             WHERE assignment_id = ?`,
            [assigned_from, currentAssignment.assignment_id]
        );

        // Insert new batch assignment
        await connection.execute(
            `INSERT INTO learner_batches
             (learner_id, batch_id, assigned_from)
             VALUES (?, ?, ?)`,
            [learner_id, new_batch_id, assigned_from]
        );

        await connection.commit();

        res.status(200).json({
            message: "Learner transferred successfully",
            old_batch_id: currentAssignment.batch_id,
            new_batch_id: Number(new_batch_id)
        });

    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Transfer Learner Error:", error);

        res.status(500).json({
            message: "Failed to transfer learner"
        });

    } finally {
        if (connection) connection.release();
    }
};


const getLearnerAssignments = async (req, res) => {
    const { id } = req.params;
    if (!isPositiveId(id)) {
        return res.status(400).json({ message: "Valid learner ID is required" });
    }
    try {
        const [learners] = await db.execute(
            "SELECT learner_id, full_name FROM learners WHERE learner_id = ?",
            [id]
        );
        if (learners.length === 0) {
            return res.status(404).json({ message: "Learner not found" });
        }

        const [assignments] = await db.execute(
            `SELECT lb.assignment_id, lb.assigned_from, lb.assigned_to,
                    b.batch_id, b.batch_name, b.course_name, b.status
             FROM learner_batches lb
             JOIN batches b ON lb.batch_id = b.batch_id
             WHERE lb.learner_id = ?
             ORDER BY lb.assigned_from DESC, lb.assignment_id DESC`,
            [id]
        );
        res.status(200).json({
            message: "Learner batch history fetched successfully",
            learner: learners[0],
            assignments: assignments.map((row) => ({
                ...row,
                assigned_from: toDateOnly(row.assigned_from),
                assigned_to: row.assigned_to ? toDateOnly(row.assigned_to) : null
            }))
        });
    } catch (error) {
        console.error("Get Learner Assignments Error:", error);
        res.status(500).json({ message: "Failed to fetch learner batch history" });
    }
};

const validateImportRow = (rawRow, defaultPassword, seenEmails) => {
    const rowNum = rawRow._rowNumber;
    const full_name = (rawRow.full_name || rawRow.name || "").trim();
    const email = (rawRow.email || "").trim();
    const mobile = (rawRow.mobile || rawRow.mobile_number || rawRow.phone || "").trim();
    const joining_date = (rawRow.joining_date || rawRow.joined || "").trim();
    const password = String(rawRow.password || defaultPassword || "");
    const batch_name = (rawRow.batch_name || rawRow.batch || "").trim();
    const batch_id_raw = (rawRow.batch_id || "").trim();

    if (!full_name) return { error: { row: rowNum, email, reason: "Full name is required" } };
    if (!email || !isValidEmail(email)) return { error: { row: rowNum, email, reason: "Valid email is required" } };

    const normalizedEmail = email.toLowerCase();
    if (seenEmails.has(normalizedEmail)) {
        return { error: { row: rowNum, email, reason: "Duplicate email in CSV file" } };
    }
    seenEmails.add(normalizedEmail);

    if (!mobile) return { error: { row: rowNum, email, reason: "Mobile number is required" } };
    if (!joining_date || !isValidDate(joining_date)) {
        return { error: { row: rowNum, email, reason: "Joining date must be YYYY-MM-DD" } };
    }
    if (!password || password.length < 8) {
        return {
            error: {
                row: rowNum,
                email,
                reason: "Password (or default password) must be at least 8 characters"
            }
        };
    }

    return {
        parsed: {
            row: rowNum,
            full_name,
            email,
            mobile,
            joining_date,
            password,
            batch_name,
            batch_id_raw
        }
    };
};

// ==========================================
// 8. Bulk import learners from CSV
// ==========================================
const bulkImportLearners = async (req, res) => {
    const csvText = req.file ? req.file.buffer.toString("utf8") : req.body?.csv;
    const defaultBatchIdRaw = req.body?.batch_id ? String(req.body.batch_id).trim() : "";
    const defaultPassword = req.body?.default_password ? String(req.body.default_password) : "";
    const defaultAssignedFrom = req.body?.assigned_from ? String(req.body.assigned_from).trim() : "";

    if (!csvText || !String(csvText).trim()) {
        return res.status(400).json({ message: "CSV file or CSV text is required" });
    }
    if (defaultBatchIdRaw && !isPositiveId(defaultBatchIdRaw)) {
        return res.status(400).json({ message: "Invalid batch_id" });
    }
    if (defaultPassword && defaultPassword.length < 8) {
        return res.status(400).json({ message: "Default password must be at least 8 characters" });
    }
    if (defaultAssignedFrom && !isValidDate(defaultAssignedFrom)) {
        return res.status(400).json({ message: "Assigned From date must be in YYYY-MM-DD format" });
    }

    const { rows } = parseCsv(csvText);
    if (rows.length === 0) {
        return res.status(400).json({ message: "CSV contains no learner rows" });
    }
    if (rows.length > 500) {
        return res.status(400).json({ message: "Maximum 500 learners allowed per CSV upload" });
    }

    const seenEmails = new Set();
    const errors = [];
    const candidates = [];
    for (const rawRow of rows) {
        const result = validateImportRow(rawRow, defaultPassword, seenEmails);
        if (result.error) errors.push(result.error);
        else candidates.push(result.parsed);
    }

    try {
        const [activeBatches] = await db.execute(
            "SELECT batch_id, batch_name FROM batches WHERE status = 'Active'"
        );
        const batchById = new Map(activeBatches.map((b) => [Number(b.batch_id), b]));
        const batchByName = new Map(
            activeBatches.map((b) => [String(b.batch_name).trim().toLowerCase(), b])
        );

        let defaultBatchId = null;
        if (defaultBatchIdRaw) {
            if (!batchById.has(Number(defaultBatchIdRaw))) {
                return res.status(404).json({ message: "Selected active batch not found" });
            }
            defaultBatchId = Number(defaultBatchIdRaw);
        }

        const resolvedRows = [];
        for (const item of candidates) {
            let batchId = defaultBatchId;
            if (item.batch_id_raw) {
                if (!isPositiveId(item.batch_id_raw) || !batchById.has(Number(item.batch_id_raw))) {
                    errors.push({
                        row: item.row,
                        email: item.email,
                        reason: `Active batch ID "${item.batch_id_raw}" not found`
                    });
                    continue;
                }
                batchId = Number(item.batch_id_raw);
            } else if (item.batch_name) {
                const matched = batchByName.get(item.batch_name.toLowerCase());
                if (!matched) {
                    errors.push({
                        row: item.row,
                        email: item.email,
                        reason: `Active batch "${item.batch_name}" not found`
                    });
                    continue;
                }
                batchId = Number(matched.batch_id);
            }
            resolvedRows.push({
                ...item,
                batch_id: batchId,
                assigned_from: defaultAssignedFrom || item.joining_date
            });
        }

        if (resolvedRows.length > 0) {
            const emailList = resolvedRows.map((item) => item.email);
            const placeholders = emailList.map(() => "?").join(", ");
            const [existingUsers] = await db.execute(
                `SELECT email FROM users WHERE email IN (${placeholders})`,
                emailList
            );
            const existingSet = new Set(existingUsers.map((u) => String(u.email).toLowerCase()));
            for (const item of resolvedRows) {
                if (existingSet.has(item.email.toLowerCase())) {
                    errors.push({
                        row: item.row,
                        email: item.email,
                        reason: "Email already registered"
                    });
                }
            }
        }

        if (errors.length > 0) {
            errors.sort((a, b) => a.row - b.row);
            return res.status(400).json({
                message: `${errors.length} row(s) failed validation. Fix the CSV and try again.`,
                errors
            });
        }

        const prepared = [];
        for (const item of resolvedRows) {
            const passwordHash = await bcrypt.hash(item.password, 10);
            prepared.push({ ...item, passwordHash });
        }

        let connection;
        const imported = [];
        try {
            connection = await db.getConnection();
            await connection.beginTransaction();

            for (const item of prepared) {
                const [userResult] = await connection.execute(
                    `INSERT INTO users (email, password_hash, role)
                     VALUES (?, ?, 'learner')`,
                    [item.email, item.passwordHash]
                );
                const [learnerResult] = await connection.execute(
                    `INSERT INTO learners (user_id, full_name, mobile, joining_date)
                     VALUES (?, ?, ?, ?)`,
                    [userResult.insertId, item.full_name, item.mobile, item.joining_date]
                );

                if (item.batch_id) {
                    await connection.execute(
                        `INSERT INTO learner_batches (learner_id, batch_id, assigned_from)
                         VALUES (?, ?, ?)`,
                        [learnerResult.insertId, item.batch_id, item.assigned_from]
                    );
                }

                imported.push({
                    learner_id: learnerResult.insertId,
                    user_id: userResult.insertId,
                    full_name: item.full_name,
                    email: item.email,
                    batch_id: item.batch_id
                });
            }

            await connection.commit();
        } catch (txError) {
            if (connection) await connection.rollback();
            throw txError;
        } finally {
            if (connection) connection.release();
        }

        const assignedCount = imported.filter((row) => row.batch_id).length;
        res.status(201).json({
            message: `Imported ${imported.length} learner(s)${assignedCount ? ` (${assignedCount} assigned to batch)` : ""}`,
            imported_count: imported.length,
            assigned_count: assignedCount,
            learners: imported
        });
    } catch (error) {
        console.error("Bulk Import Learners Error:", error);
        res.status(500).json({ message: "Failed to import learners from CSV" });
    }
};

const removeLearnersInTransaction = async (connection, rawIds) => {
    const learnerIds = [...new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
    if (learnerIds.length === 0) return { deletedCount: 0, learners: [] };

    const placeholders = learnerIds.map(() => "?").join(", ");
    const [existing] = await connection.execute(
        `SELECT l.learner_id, l.user_id, l.full_name
         FROM learners l
         JOIN users u ON l.user_id = u.user_id
         WHERE l.learner_id IN (${placeholders}) AND u.role = 'learner'`,
        learnerIds
    );
    if (existing.length === 0) return { deletedCount: 0, learners: [] };

    const foundLearnerIds = existing.map((row) => row.learner_id);
    const foundUserIds = existing.map((row) => row.user_id);
    const lPlaceholders = foundLearnerIds.map(() => "?").join(", ");
    const uPlaceholders = foundUserIds.map(() => "?").join(", ");

    await connection.execute(
        `DELETE FROM attendance_audit_logs
         WHERE attendance_id IN (
             SELECT attendance_id FROM attendance WHERE learner_id IN (${lPlaceholders})
         )`,
        foundLearnerIds
    );
    await connection.execute(
        `DELETE FROM attendance WHERE learner_id IN (${lPlaceholders})`,
        foundLearnerIds
    );
    await connection.execute(
        `DELETE FROM leave_approvals
         WHERE leave_id IN (
             SELECT leave_id FROM leave_applications WHERE learner_id IN (${lPlaceholders})
         )`,
        foundLearnerIds
    );
    await connection.execute(
        `DELETE FROM leave_applications WHERE learner_id IN (${lPlaceholders})`,
        foundLearnerIds
    );
    await connection.execute(
        `DELETE FROM learner_batches WHERE learner_id IN (${lPlaceholders})`,
        foundLearnerIds
    );
    await connection.execute(
        `DELETE FROM learners WHERE learner_id IN (${lPlaceholders})`,
        foundLearnerIds
    );
    await connection.execute(
        `DELETE FROM notifications WHERE user_id IN (${uPlaceholders})`,
        foundUserIds
    );
    await connection.execute(
        `DELETE FROM password_reset_tokens WHERE user_id IN (${uPlaceholders})`,
        foundUserIds
    );
    await connection.execute(
        `DELETE FROM users WHERE user_id IN (${uPlaceholders}) AND role = 'learner'`,
        foundUserIds
    );

    return { deletedCount: existing.length, learners: existing };
};

// ==========================================
// 9. Delete a single learner
// ==========================================
const deleteLearner = async (req, res) => {
    if (!isPositiveId(req.params.id)) {
        return res.status(400).json({ message: "Invalid learner ID" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const { deletedCount, learners } = await removeLearnersInTransaction(connection, [req.params.id]);
        if (deletedCount === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Learner not found" });
        }

        await connection.commit();
        res.status(200).json({
            message: `Learner ${learners[0].full_name} removed successfully`,
            deleted_count: deletedCount
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Delete Learner Error:", error);
        res.status(500).json({ message: "Failed to delete learner" });
    } finally {
        if (connection) connection.release();
    }
};

// ==========================================
// 10. Bulk delete learners
// ==========================================
const bulkDeleteLearners = async (req, res) => {
    const learnerIds = req.body?.learner_ids;
    if (!Array.isArray(learnerIds) || learnerIds.length === 0) {
        return res.status(400).json({ message: "Select at least one learner to delete" });
    }
    if (learnerIds.length > 500) {
        return res.status(400).json({ message: "Maximum 500 learners can be deleted at once" });
    }
    if (learnerIds.some((id) => !isPositiveId(id))) {
        return res.status(400).json({ message: "All learner_ids must be positive integers" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const { deletedCount } = await removeLearnersInTransaction(connection, learnerIds);
        if (deletedCount === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "No matching learners found" });
        }

        await connection.commit();
        res.status(200).json({
            message: `Removed ${deletedCount} learner(s) successfully`,
            deleted_count: deletedCount
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Bulk Delete Learners Error:", error);
        res.status(500).json({ message: "Failed to delete selected learners" });
    } finally {
        if (connection) connection.release();
    }
};

// ==========================================
// Export all learner controllers
// ==========================================
module.exports = {
    getLearners,
    registerLearner,
    assignLearnerToBatch,
    updateLearner,
    updateLearnerStatus,
    transferLearner,
    getLearnerAssignments,
    bulkImportLearners,
    deleteLearner,
    bulkDeleteLearners
};
