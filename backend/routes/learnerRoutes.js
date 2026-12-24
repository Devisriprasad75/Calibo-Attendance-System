
const express = require("express");
const path = require("path");
const multer = require("multer");
const router = express.Router();

const {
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
} = require("../controllers/learnerController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// Get all learners - Admin only
router.get(
    "/",
    authMiddleware,
    roleMiddleware("admin"),
    getLearners
);

const csvUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        if (ext !== ".csv") {
            return callback(new Error("Only .csv files are allowed"));
        }
        callback(null, true);
    }
});

const uploadCsvMiddleware = (req, res, next) => {
    csvUpload.single("file")(req, res, (error) => {
        if (!error) return next();
        const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        return res.status(statusCode).json({ message: error.message });
    });
};

// Bulk import learners from CSV - Admin only
router.post(
    "/bulk-import",
    authMiddleware,
    roleMiddleware("admin"),
    uploadCsvMiddleware,
    bulkImportLearners
);

// Register new learner - Admin only
router.post(
    "/",
    authMiddleware,
    roleMiddleware("admin"),
    registerLearner
);

// Assign learner to batch - Admin only
router.post(
    "/assign-batch",
    authMiddleware,
    roleMiddleware("admin"),
    assignLearnerToBatch
);

// Update learner details - Admin only
router.put(
    "/:id",
    authMiddleware,
    roleMiddleware("admin"),
    updateLearner
);

// Activate / Deactivate learner - Admin only
router.patch(
    "/:id/status",
    authMiddleware,
    roleMiddleware("admin"),
    updateLearnerStatus
);

// Transfer learner between batches - Admin only
router.post(
    "/transfer-batch",
    authMiddleware,
    roleMiddleware("admin"),
    transferLearner
);

// Delete single learner - Admin only
router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware("admin"),
    deleteLearner
);

// Bulk delete learners - Admin only
router.post(
    "/bulk-delete",
    authMiddleware,
    roleMiddleware("admin"),
    bulkDeleteLearners
);

// View learner batch assignment and transfer history - Admin only
router.get(
    "/:id/assignments",
    authMiddleware,
    roleMiddleware("admin"),
    getLearnerAssignments
);

module.exports = router;
