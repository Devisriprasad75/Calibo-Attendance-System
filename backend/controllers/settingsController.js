const db = require("../config/db");

const getSettings = async (_req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT setting_key, setting_value
             FROM academy_settings
             WHERE setting_key IN (
                'trainer_leave_approval_enabled',
                'allow_past_leave_applications',
                'attendance_correction_window_days'
             )`
        );
        const map = Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value]));
        const settings = {
            trainer_leave_approval_enabled: map.trainer_leave_approval_enabled !== "0",
            allow_past_leave_applications: map.allow_past_leave_applications !== "0",
            attendance_correction_window_days: map.attendance_correction_window_days !== undefined
                ? Number(map.attendance_correction_window_days)
                : 7
        };
        res.status(200).json({ message: "Academy settings fetched successfully", settings });
    } catch (error) {
        console.error("Get Settings Error:", error);
        res.status(500).json({ message: "Failed to fetch academy settings" });
    }
};

const updateSettings = async (req, res) => {
    const {
        trainer_leave_approval_enabled,
        allow_past_leave_applications,
        attendance_correction_window_days = 7
    } = req.body;
    if (typeof trainer_leave_approval_enabled !== "boolean" ||
        typeof allow_past_leave_applications !== "boolean") {
        return res.status(400).json({ message: "Leave policy settings must be true or false" });
    }
    const parsedWindow = Number(attendance_correction_window_days);
    if (!Number.isInteger(parsedWindow) || parsedWindow < 0 || parsedWindow > 365) {
        return res.status(400).json({
            message: "Correction window days must be an integer between 0 and 365"
        });
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const entries = [
            ["trainer_leave_approval_enabled", trainer_leave_approval_enabled ? "1" : "0"],
            ["allow_past_leave_applications", allow_past_leave_applications ? "1" : "0"],
            ["attendance_correction_window_days", String(parsedWindow)]
        ];
        for (const [key, value] of entries) {
            await connection.execute(
                `INSERT INTO academy_settings (setting_key, setting_value, updated_by)
                 VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
                [key, value, req.user.user_id]
            );
        }
        await connection.commit();
        res.status(200).json({ message: "Academy settings updated successfully" });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("Update Settings Error:", error);
        res.status(500).json({ message: "Failed to update academy settings" });
    } finally {
        if (connection) connection.release();
    }
};

const getLeaveApprovalSetting = async (_req, res) => {
    try {
        const [rows] = await db.execute(
            `SELECT setting_key, setting_value FROM academy_settings
             WHERE setting_key IN ('trainer_leave_approval_enabled', 'attendance_correction_window_days')`
        );
        const map = Object.fromEntries(rows.map((row) => [row.setting_key, row.setting_value]));
        res.status(200).json({
            trainer_leave_approval_enabled: map.trainer_leave_approval_enabled !== "0",
            attendance_correction_window_days: map.attendance_correction_window_days !== undefined
                ? Number(map.attendance_correction_window_days)
                : 7
        });
    } catch (error) {
        console.error("Get Leave Approval Setting Error:", error);
        res.status(500).json({ message: "Failed to fetch leave approval setting" });
    }
};

const getSetting = async (connection, key, fallback) => {
    const [rows] = await connection.execute(
        "SELECT setting_value FROM academy_settings WHERE setting_key = ?",
        [key]
    );
    if (rows.length === 0) return fallback;
    return rows[0].setting_value === "1";
};

const getNumericSetting = async (connection, key, fallback) => {
    const [rows] = await connection.execute(
        "SELECT setting_value FROM academy_settings WHERE setting_key = ?",
        [key]
    );
    if (rows.length === 0) return fallback;
    const num = Number(rows[0].setting_value);
    return Number.isFinite(num) ? num : fallback;
};

module.exports = {
    getSettings,
    updateSettings,
    getLeaveApprovalSetting,
    getSetting,
    getNumericSetting
};
