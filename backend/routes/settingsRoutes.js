const express = require("express");
const router = express.Router();
const {
    getSettings,
    updateSettings,
    getLeaveApprovalSetting
} = require("../controllers/settingsController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/", authMiddleware, roleMiddleware("admin"), getSettings);
router.get("/leave-approval", authMiddleware, roleMiddleware("admin", "trainer"), getLeaveApprovalSetting);
router.put("/", authMiddleware, roleMiddleware("admin"), updateSettings);

module.exports = router;
