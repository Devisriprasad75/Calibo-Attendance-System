const express = require("express");
const router = express.Router();
const { getReport, getDailyReport, getBatchReport } = require("../controllers/reportController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/", authMiddleware, roleMiddleware("admin", "trainer", "learner"), getReport);
router.get("/daily", authMiddleware, roleMiddleware("admin", "trainer"), getDailyReport);
router.get("/monthly", authMiddleware, roleMiddleware("admin", "trainer", "learner"), getReport);
router.get("/learner", authMiddleware, roleMiddleware("admin", "trainer", "learner"), getReport);
router.get("/batch", authMiddleware, roleMiddleware("admin", "trainer"), getBatchReport);

module.exports = router;
