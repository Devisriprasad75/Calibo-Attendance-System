const express = require("express");
const router = express.Router();
const {
    adminDashboard,
    trainerDashboard,
    learnerDashboard
} = require("../controllers/dashboardController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/admin", authMiddleware, roleMiddleware("admin"), adminDashboard);
router.get("/trainer", authMiddleware, roleMiddleware("trainer"), trainerDashboard);
router.get("/learner", authMiddleware, roleMiddleware("learner"), learnerDashboard);

module.exports = router;
