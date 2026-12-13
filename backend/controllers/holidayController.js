const db = require("../config/db");
const { isValidDate } = require("../utils/dateUtils");

const getHolidays = async (_req, res) => {
    try {
        const [holidays] = await db.execute(
            "SELECT * FROM holidays ORDER BY holiday_date"
        );
        res.status(200).json({ message: "Holidays fetched successfully", holidays });
    } catch (error) {
        console.error("Get Holidays Error:", error);
        res.status(500).json({ message: "Failed to fetch holidays" });
    }
};

const createHoliday = async (req, res) => {
    const { holiday_name, holiday_date, description } = req.body;
    if (!holiday_name || !isValidDate(holiday_date)) {
        return res.status(400).json({ message: "Holiday name and valid date are required" });
    }
    try {
        const [result] = await db.execute(
            `INSERT INTO holidays (holiday_name, holiday_date, description)
             VALUES (?, ?, ?)`,
            [holiday_name, holiday_date, description || null]
        );
        res.status(201).json({ message: "Holiday created successfully", holiday_id: result.insertId });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "A holiday already exists on this date" });
        }
        console.error("Create Holiday Error:", error);
        res.status(500).json({ message: "Failed to create holiday" });
    }
};

const updateHoliday = async (req, res) => {
    const { holiday_name, holiday_date, description } = req.body;
    if (!holiday_name || !isValidDate(holiday_date)) {
        return res.status(400).json({ message: "Holiday name and valid date are required" });
    }
    try {
        const [result] = await db.execute(
            `UPDATE holidays
             SET holiday_name = ?, holiday_date = ?, description = ?
             WHERE holiday_id = ?`,
            [holiday_name, holiday_date, description || null, req.params.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Holiday not found" });
        }
        res.status(200).json({ message: "Holiday updated successfully" });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "A holiday already exists on this date" });
        }
        console.error("Update Holiday Error:", error);
        res.status(500).json({ message: "Failed to update holiday" });
    }
};

const deleteHoliday = async (req, res) => {
    try {
        const [result] = await db.execute(
            "DELETE FROM holidays WHERE holiday_id = ?",
            [req.params.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Holiday not found" });
        }
        res.status(200).json({ message: "Holiday deleted successfully" });
    } catch (error) {
        console.error("Delete Holiday Error:", error);
        res.status(500).json({ message: "Failed to delete holiday" });
    }
};

module.exports = { getHolidays, createHoliday, updateHoliday, deleteHoliday };
