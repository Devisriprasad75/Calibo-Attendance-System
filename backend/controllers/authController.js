
const crypto = require("crypto");
const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { isPositiveId } = require("../utils/dateUtils");

// Login Controller
const login = async (req, res) => {
    try {
        const identifier = (req.body.email || req.body.username || "").trim();
        const { password } = req.body;

        // Validate input
        if (!identifier || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Find user in database
        const [users] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [identifier]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const user = users[0];

        // Check account status
        if (!user.is_active) {
            return res.status(403).json({
                message: "Your account is inactive"
            });
        }

        // Compare password
        const isMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                user_id: user.user_id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // Send response
        res.status(200).json({
            message: "Login successful",
            token,
            user: {
                user_id: user.user_id,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        res.status(500).json({
            message: "Internal server error"
        });
    }
};

const getProfile = async (req, res) => {
    try {
        const [users] = await db.execute(
            `SELECT user_id, email, role, is_active, created_at
             FROM users WHERE user_id = ?`,
            [req.user.user_id]
        );
        if (users.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        let profile = users[0];
        if (profile.role === "learner") {
            const [rows] = await db.execute(
                `SELECT l.*, b.batch_id, b.batch_name, b.course_name
                 FROM learners l
                 LEFT JOIN learner_batches lb
                   ON l.learner_id = lb.learner_id AND lb.assigned_to IS NULL
                 LEFT JOIN batches b ON lb.batch_id = b.batch_id
                 WHERE l.user_id = ?`,
                [profile.user_id]
            );
            if (rows.length) profile = { ...profile, ...rows[0] };
        } else if (profile.role === "trainer") {
            const [rows] = await db.execute(
                `SELECT t.trainer_id, t.user_id, t.full_name, t.mobile,
                        GROUP_CONCAT(DISTINCT b.batch_name ORDER BY b.batch_name SEPARATOR ', ') AS assigned_batches
                 FROM trainers t
                 LEFT JOIN trainer_batches tb
                   ON tb.trainer_id = t.trainer_id AND tb.assigned_to IS NULL
                 LEFT JOIN batches b ON tb.batch_id = b.batch_id
                 WHERE t.user_id = ?
                 GROUP BY t.trainer_id, t.user_id, t.full_name, t.mobile`,
                [profile.user_id]
            );
            if (rows.length) profile = { ...profile, ...rows[0] };
        }

        res.status(200).json({ message: "Profile fetched successfully", profile });
    } catch (error) {
        console.error("Get Profile Error:", error);
        res.status(500).json({ message: "Failed to fetch profile" });
    }
};

const changePassword = async (req, res) => {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) {
        return res.status(400).json({
            message: "Current password and new password are required"
        });
    }
    if (new_password.length < 8) {
        return res.status(400).json({
            message: "New password must be at least 8 characters"
        });
    }

    try {
        const [users] = await db.execute(
            "SELECT password_hash FROM users WHERE user_id = ?",
            [req.user.user_id]
        );
        if (users.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }
        const matches = await bcrypt.compare(current_password, users[0].password_hash);
        if (!matches) {
            return res.status(401).json({ message: "Current password is incorrect" });
        }

        const passwordHash = await bcrypt.hash(new_password, 10);
        await db.execute(
            "UPDATE users SET password_hash = ? WHERE user_id = ?",
            [passwordHash, req.user.user_id]
        );
        res.status(200).json({ message: "Password changed successfully" });
    } catch (error) {
        console.error("Change Password Error:", error);
        res.status(500).json({ message: "Failed to change password" });
    }
};

const forgotPassword = async (req, res) => {
    const email = (req.body.email || "").trim();
    if (!email) {
        return res.status(400).json({ message: "Email is required" });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [users] = await connection.execute(
            "SELECT user_id, email, is_active FROM users WHERE email = ?",
            [email]
        );

        if (users.length > 0 && users[0].is_active) {
            const user = users[0];
            const rawToken = String(crypto.randomInt(100000, 1000000));
            const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");

            // Invalidate previous unused reset tokens for this user
            await connection.execute(
                "UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL",
                [user.user_id]
            );
            await connection.execute(
                `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
                 VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
                [user.user_id, tokenHash]
            );

            // Notify active administrators for assistance when SMTP is unavailable
            const [admins] = await connection.execute(
                "SELECT user_id FROM users WHERE role = 'admin' AND is_active = 1"
            );
            for (const admin of admins) {
                await connection.execute(
                    "INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, 0)",
                    [admin.user_id, `Password reset requested by ${user.email}.`]
                );
            }

            if (process.env.NODE_ENV !== "production") {
                console.info(`[Password Reset] Verification code for ${user.email}: ${rawToken} (valid 15m)`);
            }
        }

        await connection.commit();
        res.status(200).json({
            message: "If an active account exists for that email, a reset code has been generated (valid for 15 minutes). Contact your administrator or check server logs in local mode."
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Forgot Password Error:", error);
        res.status(500).json({ message: "Failed to process password reset request" });
    } finally {
        if (connection) connection.release();
    }
};

const resetPassword = async (req, res) => {
    const email = (req.body.email || "").trim();
    const token = String(req.body.token || "").trim();
    const { new_password } = req.body;

    if (!email || !token || !new_password) {
        return res.status(400).json({
            message: "Email, reset code, and new password are required"
        });
    }
    if (new_password.length < 8) {
        return res.status(400).json({
            message: "New password must be at least 8 characters"
        });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
        const [rows] = await connection.execute(
            `SELECT prt.token_id, prt.user_id
             FROM password_reset_tokens prt
             JOIN users u ON prt.user_id = u.user_id
             WHERE u.email = ?
               AND u.is_active = 1
               AND prt.token_hash = ?
               AND prt.used_at IS NULL
               AND prt.expires_at > NOW()
             ORDER BY prt.token_id DESC
             LIMIT 1
             FOR UPDATE`,
            [email, tokenHash]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(400).json({ message: "Invalid or expired reset code" });
        }

        const passwordHash = await bcrypt.hash(new_password, 10);
        await connection.execute(
            "UPDATE users SET password_hash = ? WHERE user_id = ?",
            [passwordHash, rows[0].user_id]
        );
        await connection.execute(
            "UPDATE password_reset_tokens SET used_at = NOW() WHERE token_id = ?",
            [rows[0].token_id]
        );

        await connection.commit();
        res.status(200).json({ message: "Password has been reset successfully. You can now sign in." });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Reset Password Error:", error);
        res.status(500).json({ message: "Failed to reset password" });
    } finally {
        if (connection) connection.release();
    }
};

const adminResetPassword = async (req, res) => {
    const { id } = req.params;
    const { new_password } = req.body;

    if (!isPositiveId(id)) {
        return res.status(400).json({ message: "Valid user ID is required" });
    }
    if (!new_password || String(new_password).length < 8) {
        return res.status(400).json({ message: "New password must be at least 8 characters" });
    }

    try {
        const [users] = await db.execute(
            "SELECT user_id, email, role FROM users WHERE user_id = ?",
            [id]
        );
        if (users.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        const passwordHash = await bcrypt.hash(String(new_password), 10);
        await db.execute(
            "UPDATE users SET password_hash = ? WHERE user_id = ?",
            [passwordHash, id]
        );
        await db.execute(
            "INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, 0)",
            [id, "Your password was reset by an administrator."]
        );

        res.status(200).json({ message: `Password updated for ${users[0].email}` });
    } catch (error) {
        console.error("Admin Reset Password Error:", error);
        res.status(500).json({ message: "Failed to reset user password" });
    }
};

module.exports = { login, getProfile, changePassword, forgotPassword, resetPassword, adminResetPassword };
