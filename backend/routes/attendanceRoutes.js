const express = require("express");
const router = express.Router();

const {
    getMyBatches,
    getBatchRoster,
    getDailyAttendance,
    saveAttendance,
    correctAttendance,
    getAttendanceHistory,
    getAttendanceAuditLogs
} = require("../controllers/attendanceController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/batches", authMiddleware, roleMiddleware("admin", "trainer"), getMyBatches);
router.get("/batches/:id/learners", authMiddleware, roleMiddleware("admin", "trainer"), getBatchRoster);
router.get("/daily", authMiddleware, roleMiddleware("admin", "trainer"), getDailyAttendance);
router.post("/", authMiddleware, roleMiddleware("admin", "trainer"), saveAttendance);
router.put("/:id", authMiddleware, roleMiddleware("admin", "trainer"), correctAttendance);
router.get("/history", authMiddleware, roleMiddleware("admin", "trainer", "learner"), getAttendanceHistory);
router.get("/audit-logs", authMiddleware, roleMiddleware("admin", "trainer"), getAttendanceAuditLogs);

module.exports = router;
