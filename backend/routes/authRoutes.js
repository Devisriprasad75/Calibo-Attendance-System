
const express = require("express");

const router = express.Router();

const {
    login,
    getProfile,
    changePassword,
    forgotPassword,
    resetPassword,
    adminResetPassword
} = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const { createRateLimiter } = require("../middleware/securityMiddleware");

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "Too many authentication attempts. Please wait a few minutes and try again."
});

// Login & Password APIs
router.post("/login", authLimiter, login);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);
router.get("/profile", authMiddleware, getProfile);
router.put("/change-password", authMiddleware, changePassword);
router.patch("/users/:id/reset-password", authMiddleware, roleMiddleware("admin"), adminResetPassword);

module.exports = router;
