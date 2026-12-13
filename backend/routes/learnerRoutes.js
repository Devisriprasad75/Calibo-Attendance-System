
const express = require("express");
const router = express.Router();

const {
    getLearners,
    registerLearner,
    assignLearnerToBatch,
    updateLearner,
    updateLearnerStatus,
    transferLearner,
    getLearnerAssignments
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

// View learner batch assignment and transfer history - Admin only
router.get(
    "/:id/assignments",
    authMiddleware,
    roleMiddleware("admin"),
    getLearnerAssignments
);

module.exports = router;
