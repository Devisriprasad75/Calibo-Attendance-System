
const express = require("express");
const router = express.Router();

const {
    getBatches,
    createBatch,
    updateBatch,
    updateBatchStatus,
    deleteBatch
} = require("../controllers/batchController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

// Get all batches - Admin only
router.get(
    "/",
    authMiddleware,
    roleMiddleware("admin"),
    getBatches
);

// Create a new batch - Admin only
router.post(
    "/",
    authMiddleware,
    roleMiddleware("admin"),
    createBatch
);

// Update an existing batch - Admin only
router.put(
    "/:id",
    authMiddleware,
    roleMiddleware("admin"),
    updateBatch
);

router.patch(
    "/:id/status",
    authMiddleware,
    roleMiddleware("admin"),
    updateBatchStatus
);

// Delete an existing batch - Admin only
router.delete(
    "/:id",
    authMiddleware,
    roleMiddleware("admin"),
    deleteBatch
);

module.exports = router;
