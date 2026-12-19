const db = require("../config/db");
const bcrypt = require("bcryptjs");
const { isValidDate, toDateOnly } = require("../utils/dateUtils");
const { isValidEmail } = require("../utils/validationUtils");

const getTrainers = async (req, res) => {
    try {
        const [trainers] = await db.execute(
            `SELECT t.trainer_id, t.full_name, t.mobile, u.user_id, u.email,
                    u.is_active, u.created_at,
                    GROUP_CONCAT(DISTINCT b.batch_name ORDER BY b.batch_name SEPARATOR ', ') AS assigned_batches
             FROM trainers t
             JOIN users u ON t.user_id = u.user_id
             LEFT JOIN trainer_batches tb
               ON tb.trainer_id = t.trainer_id AND tb.assigned_to IS NULL
             LEFT JOIN batches b ON tb.batch_id = b.batch_id
             GROUP BY t.trainer_id, t.full_name, t.mobile, u.user_id, u.email,
                      u.is_active, u.created_at
             ORDER BY t.trainer_id DESC`
        );
        res.status(200).json({ message: "Trainers fetched successfully", trainers });
    } catch (error) {
        console.error("Get Trainers Error:", error);
        res.status(500).json({ message: "Failed to fetch trainers" });
    }
};

const registerTrainer = async (req, res) => {
    const { full_name, email, mobile, password } = req.body;
    if (!full_name || !email || !mobile || !password) {
        return res.status(400).json({ message: "All trainer fields are required" });
    }
    if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Please provide a valid email address" });
    }
    if (password.length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [existing] = await connection.execute(
            "SELECT user_id FROM users WHERE email = ?",
            [email]
        );
        if (existing.length > 0) {
            await connection.rollback();
            return res.status(409).json({ message: "Email already registered" });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const [userResult] = await connection.execute(
            "INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, 'trainer', 1)",
            [email, passwordHash]
        );
        const [trainerResult] = await connection.execute(
            "INSERT INTO trainers (user_id, full_name, mobile) VALUES (?, ?, ?)",
            [userResult.insertId, full_name, mobile]
        );

        await connection.commit();
        res.status(201).json({
            message: "Trainer registered successfully",
            trainer_id: trainerResult.insertId,
            user_id: userResult.insertId
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Register Trainer Error:", error);
        res.status(500).json({ message: "Failed to register trainer" });
    } finally {
        if (connection) connection.release();
    }
};

const updateTrainer = async (req, res) => {
    const { id } = req.params;
    const { full_name, email, mobile } = req.body;
    if (!full_name || !email || !mobile) {
        return res.status(400).json({ message: "Full name, email and mobile are required" });
    }
    if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Please provide a valid email address" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [trainers] = await connection.execute(
            "SELECT user_id FROM trainers WHERE trainer_id = ?",
            [id]
        );
        if (trainers.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Trainer not found" });
        }

        const userId = trainers[0].user_id;
        const [existing] = await connection.execute(
            "SELECT user_id FROM users WHERE email = ? AND user_id != ?",
            [email, userId]
        );
        if (existing.length > 0) {
            await connection.rollback();
            return res.status(409).json({ message: "Email already registered" });
        }

        await connection.execute(
            "UPDATE users SET email = ? WHERE user_id = ?",
            [email, userId]
        );
        await connection.execute(
            "UPDATE trainers SET full_name = ?, mobile = ? WHERE trainer_id = ?",
            [full_name, mobile, id]
        );

        await connection.commit();
        res.status(200).json({ message: "Trainer updated successfully" });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Update Trainer Error:", error);
        res.status(500).json({ message: "Failed to update trainer" });
    } finally {
        if (connection) connection.release();
    }
};

const updateTrainerStatus = async (req, res) => {
    const { id } = req.params;
    const { is_active } = req.body;
    if (typeof is_active !== "boolean") {
        return res.status(400).json({ message: "is_active must be true or false" });
    }

    try {
        const [trainers] = await db.execute(
            "SELECT user_id FROM trainers WHERE trainer_id = ?",
            [id]
        );
        if (trainers.length === 0) {
            return res.status(404).json({ message: "Trainer not found" });
        }
        await db.execute(
            "UPDATE users SET is_active = ? WHERE user_id = ?",
            [is_active, trainers[0].user_id]
        );
        res.status(200).json({
            message: is_active
                ? "Trainer account activated successfully"
                : "Trainer account deactivated successfully"
        });
    } catch (error) {
        console.error("Update Trainer Status Error:", error);
        res.status(500).json({ message: "Failed to update trainer status" });
    }
};

const assignTrainerToBatch = async (req, res) => {
    const { trainer_id, batch_id, assigned_from } = req.body;
    if (!trainer_id || !batch_id || !assigned_from) {
        return res.status(400).json({
            message: "Trainer ID, batch ID and assigned-from date are required"
        });
    }
    if (!isValidDate(assigned_from)) {
        return res.status(400).json({
            message: "Assigned-from date must be in YYYY-MM-DD format"
        });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [trainers] = await connection.execute(
            `SELECT t.trainer_id, u.is_active
             FROM trainers t
             JOIN users u ON t.user_id = u.user_id
             WHERE t.trainer_id = ?
             FOR UPDATE`,
            [trainer_id]
        );
        if (trainers.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Trainer not found" });
        }
        if (!trainers[0].is_active) {
            await connection.rollback();
            return res.status(400).json({ message: "Cannot assign an inactive trainer to a batch" });
        }

        const [batches] = await connection.execute(
            "SELECT batch_id FROM batches WHERE batch_id = ? AND status = 'Active'",
            [batch_id]
        );
        if (batches.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Active batch not found" });
        }

        const [existing] = await connection.execute(
            `SELECT assignment_id FROM trainer_batches
             WHERE trainer_id = ? AND batch_id = ? AND assigned_to IS NULL`,
            [trainer_id, batch_id]
        );
        if (existing.length > 0) {
            await connection.rollback();
            return res.status(409).json({ message: "Trainer is already assigned to this batch" });
        }

        await connection.execute(
            `INSERT INTO trainer_batches (trainer_id, batch_id, assigned_from)
             VALUES (?, ?, ?)`,
            [trainer_id, batch_id, assigned_from]
        );
        await connection.commit();
        res.status(201).json({ message: "Trainer assigned to batch successfully" });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Assign Trainer Error:", error);
        res.status(500).json({ message: "Failed to assign trainer" });
    } finally {
        if (connection) connection.release();
    }
};

const getTrainerAssignments = async (req, res) => {
    const requestedTrainerId = req.params.id;
    try {
        let trainerId = requestedTrainerId;

        if (req.user.role === "trainer") {
            const [trainers] = await db.execute(
                "SELECT trainer_id FROM trainers WHERE user_id = ?",
                [req.user.user_id]
            );
            if (trainers.length === 0) {
                return res.status(404).json({ message: "Trainer profile not found" });
            }
            trainerId = trainers[0].trainer_id;
        }

        const [assignments] = await db.execute(
            `SELECT tb.assignment_id, tb.assigned_from, tb.assigned_to,
                    b.batch_id, b.batch_name, b.course_name, b.start_date, b.end_date, b.status
             FROM trainer_batches tb
             JOIN batches b ON tb.batch_id = b.batch_id
             WHERE tb.trainer_id = ?
             ORDER BY tb.assigned_from DESC, tb.assignment_id DESC`,
            [trainerId]
        );
        res.status(200).json({ message: "Trainer assignments fetched successfully", assignments });
    } catch (error) {
        console.error("Get Trainer Assignments Error:", error);
        res.status(500).json({ message: "Failed to fetch trainer assignments" });
    }
};

const unassignTrainerFromBatch = async (req, res) => {
    const { trainer_id, batch_id, assigned_to } = req.body;
    if (!trainer_id || !batch_id || !assigned_to) {
        return res.status(400).json({
            message: "Trainer ID, batch ID and assigned-to date are required"
        });
    }
    if (!isValidDate(assigned_to)) {
        return res.status(400).json({
            message: "Assigned-to date must be in YYYY-MM-DD format"
        });
    }

    try {
        const [activeRows] = await db.execute(
            `SELECT assignment_id, assigned_from
             FROM trainer_batches
             WHERE trainer_id = ? AND batch_id = ? AND assigned_to IS NULL`,
            [trainer_id, batch_id]
        );
        if (activeRows.length === 0) {
            return res.status(404).json({ message: "Active trainer assignment not found" });
        }
        if (assigned_to < toDateOnly(activeRows[0].assigned_from)) {
            return res.status(400).json({
                message: "End date cannot be earlier than the assignment start date"
            });
        }
        await db.execute(
            `UPDATE trainer_batches
             SET assigned_to = ?
             WHERE assignment_id = ?`,
            [assigned_to, activeRows[0].assignment_id]
        );
        res.status(200).json({ message: "Trainer unassigned successfully" });
    } catch (error) {
        console.error("Unassign Trainer Error:", error);
        res.status(500).json({ message: "Failed to unassign trainer" });
    }
};

module.exports = {
    getTrainers,
    registerTrainer,
    updateTrainer,
    updateTrainerStatus,
    assignTrainerToBatch,
    getTrainerAssignments,
    unassignTrainerFromBatch
};
