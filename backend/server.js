
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const db = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const batchRoutes = require("./routes/batchRoutes");
const learnerRoutes = require("./routes/learnerRoutes");
const trainerRoutes = require("./routes/trainerRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const holidayRoutes = require("./routes/holidayRoutes");
const reportRoutes = require("./routes/reportRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const settingsRoutes = require("./routes/settingsRoutes");

const authMiddleware = require("./middleware/authMiddleware");
const roleMiddleware = require("./middleware/roleMiddleware");
const { securityHeaders } = require("./middleware/securityMiddleware");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
    : null;

// Middleware
app.use(securityHeaders);
app.use(cors(allowedOrigins ? { origin: allowedOrigins } : undefined));
app.use(express.json());

// Health Check API
app.get("/api/health", async (_req, res) => {
    try {
        await db.execute("SELECT 1");
        res.status(200).json({
            status: "ok",
            database: "connected",
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({
            status: "error",
            database: "disconnected",
            message: error.message
        });
    }
});

// Authentication Routes
app.use("/api/auth", authRoutes);

// Batch Management Routes
app.use("/api/batches", batchRoutes);

// Learner Management Routes
app.use("/api/learners", learnerRoutes);

// Trainer Management Routes
app.use("/api/trainers", trainerRoutes);

// Attendance Management Routes
app.use("/api/attendance", attendanceRoutes);

// Leave Management Routes
app.use("/api/leaves", leaveRoutes);

// Holiday Management Routes
app.use("/api/holidays", holidayRoutes);

// Reports and Dashboards
app.use("/api/reports", reportRoutes);
app.use("/api/dashboards", dashboardRoutes);
app.use("/api/settings", settingsRoutes);

// Protected Profile API
app.get("/api/profile", authMiddleware, (req, res) => {
    res.status(200).json({
        message: "Access granted!",
        user: req.user
    });
});

// Admin-only API
app.get(
    "/api/admin/dashboard",
    authMiddleware,
    roleMiddleware("admin"),
    (req, res) => {
        res.status(200).json({
            message: "Welcome to Admin Dashboard",
            role: req.user.role
        });
    }
);

// Trainer-only API
app.get(
    "/api/trainer/dashboard",
    authMiddleware,
    roleMiddleware("trainer"),
    (req, res) => {
        res.status(200).json({
            message: "Welcome to Trainer Dashboard",
            role: req.user.role
        });
    }
);

// Learner-only API
app.get(
    "/api/learner/dashboard",
    authMiddleware,
    roleMiddleware("learner"),
    (req, res) => {
        res.status(200).json({
            message: "Welcome to Learner Dashboard",
            role: req.user.role
        });
    }
);

// Test API
app.get("/", (req, res) => {
    res.send("Calibo Attendance System Backend is Running!");
});

// Unknown API route handler
app.use("/api", (_req, res) => {
    res.status(404).json({ message: "API endpoint not found" });
});

// Global error handler
app.use((err, _req, res, _next) => {
    console.error("Unhandled Server Error:", err);
    res.status(err.status || 500).json({
        message: err.status ? err.message : "Internal server error"
    });
});

const validateEnv = (env = process.env) => {
    const required = ["DB_HOST", "DB_USER", "DB_NAME", "JWT_SECRET"];
    const missing = required.filter((key) => !env[key] || !String(env[key]).trim());
    if (missing.length > 0) {
        throw new Error(`Missing required environment variable(s): ${missing.join(", ")}`);
    }
};

// Test database connection
async function startServer() {
    try {
        validateEnv();
        const connection = await db.getConnection();

        console.log("MySQL Database Connected Successfully!");

        connection.release();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Database Connection Failed:", error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    startServer();
}

module.exports = { app, startServer, validateEnv };
