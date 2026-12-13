const express = require("express");
const router = express.Router();

const {
    getTrainers,
    registerTrainer,
    updateTrainer,
    updateTrainerStatus,
    assignTrainerToBatch,
    getTrainerAssignments,
    unassignTrainerFromBatch
} = require("../controllers/trainerController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/", authMiddleware, roleMiddleware("admin"), getTrainers);
router.post("/", authMiddleware, roleMiddleware("admin"), registerTrainer);
router.put("/:id", authMiddleware, roleMiddleware("admin"), updateTrainer);
router.patch("/:id/status", authMiddleware, roleMiddleware("admin"), updateTrainerStatus);
router.post("/assign-batch", authMiddleware, roleMiddleware("admin"), assignTrainerToBatch);
router.post("/unassign-batch", authMiddleware, roleMiddleware("admin"), unassignTrainerFromBatch);
router.get("/:id/assignments", authMiddleware, roleMiddleware("admin", "trainer"), getTrainerAssignments);

module.exports = router;
