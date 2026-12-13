const express = require("express");
const router = express.Router();

const {
    getHolidays,
    createHoliday,
    updateHoliday,
    deleteHoliday
} = require("../controllers/holidayController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

router.get("/", authMiddleware, getHolidays);
router.post("/", authMiddleware, roleMiddleware("admin"), createHoliday);
router.put("/:id", authMiddleware, roleMiddleware("admin"), updateHoliday);
router.delete("/:id", authMiddleware, roleMiddleware("admin"), deleteHoliday);

module.exports = router;
