
const db = require("../config/db");
const { isValidDate, isPositiveId } = require("../utils/dateUtils");

// Get all batches
const getBatches = async (req, res) => {
    try {
        const [batches] = await db.execute(
            `SELECT b.*,
                    tr.assigned_trainers,
                    COALESCE(lr.learner_count, 0) AS learner_count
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
             ORDER BY b.batch_id DESC`
        );

        res.status(200).json({
            message: "Batches fetched successfully",
            batches
        });

    } catch (error) {
        console.error("Get Batches Error:", error);

        res.status(500).json({
            message: "Failed to fetch batches"
        });
    }
};

// Create a new batch
const createBatch = async (req, res) => {
    try {
        const {
            batch_name,
            course_name,
            start_date,
            end_date,
            status
        } = req.body;

        if (!batch_name || !course_name || !start_date || !end_date) {
            return res.status(400).json({
                message: "All required batch fields must be provided"
            });
        }

        if (!isValidDate(start_date) || !isValidDate(end_date)) {
            return res.status(400).json({
                message: "Start and end dates must use YYYY-MM-DD format"
            });
        }

        if (end_date < start_date) {
            return res.status(400).json({
                message: "End date cannot be before start date"
            });
        }

        const batchStatus = status || "Active";

        if (!["Active", "Completed", "Inactive"].includes(batchStatus)) {
            return res.status(400).json({
                message: "Invalid batch status"
            });
        }

        const [result] = await db.execute(
            `INSERT INTO batches
            (batch_name, course_name, start_date, end_date, status)
            VALUES (?, ?, ?, ?, ?)`,
            [
                batch_name,
                course_name,
                start_date,
                end_date,
                batchStatus
            ]
        );

        res.status(201).json({
            message: "Batch created successfully",
            batch_id: result.insertId
        });

    } catch (error) {
        console.error("Create Batch Error:", error);

        res.status(500).json({
            message: "Failed to create batch"
        });
    }
};

// Update an existing batch
const updateBatch = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isPositiveId(id)) {
            return res.status(400).json({ message: "Valid batch ID is required" });
        }

        const {
            batch_name,
            course_name,
            start_date,
            end_date,
            status
        } = req.body;

        if (!batch_name || !course_name || !start_date || !end_date || !status) {
            return res.status(400).json({
                message: "All batch fields are required"
            });
        }

        if (!isValidDate(start_date) || !isValidDate(end_date)) {
            return res.status(400).json({
                message: "Start and end dates must use YYYY-MM-DD format"
            });
        }

        if (end_date < start_date) {
            return res.status(400).json({
                message: "End date cannot be before start date"
            });
        }

        if (!["Active", "Completed", "Inactive"].includes(status)) {
            return res.status(400).json({
                message: "Invalid batch status"
            });
        }

        const [result] = await db.execute(
            `UPDATE batches
            SET batch_name = ?,
                course_name = ?,
                start_date = ?,
                end_date = ?,
                status = ?
            WHERE batch_id = ?`,
            [
                batch_name,
                course_name,
                start_date,
                end_date,
                status,
                id
            ]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Batch not found"
            });
        }

        res.status(200).json({
            message: "Batch updated successfully"
        });

    } catch (error) {
        console.error("Update Batch Error:", error);

        res.status(500).json({
            message: "Failed to update batch"
        });
    }
};

// Activate or deactivate a batch
const updateBatchStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!["Active", "Completed", "Inactive"].includes(status)) {
        return res.status(400).json({ message: "Invalid batch status" });
    }

    try {
        const [result] = await db.execute(
            "UPDATE batches SET status = ? WHERE batch_id = ?",
            [status, id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Batch not found" });
        }
        res.status(200).json({ message: `Batch status changed to ${status}` });
    } catch (error) {
        console.error("Update Batch Status Error:", error);
        res.status(500).json({ message: "Failed to update batch status" });
    }
};

// Delete an existing batch
const deleteBatch = async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.execute(
            "DELETE FROM batches WHERE batch_id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Batch not found"
            });
        }

        res.status(200).json({
            message: "Batch deleted successfully"
        });

    } catch (error) {
        console.error("Delete Batch Error:", error);

        if (error.code === "ER_ROW_IS_REFERENCED_2") {
            return res.status(409).json({
                message: "Cannot delete this batch because it has related records"
            });
        }

        res.status(500).json({
            message: "Failed to delete batch"
        });
    }
};

module.exports = {
    getBatches,
    createBatch,
    updateBatch,
    updateBatchStatus,
    deleteBatch
};
