const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const router = express.Router();

const {
    applyLeave,
    getMyLeaves,
    cancelLeave,
    getLeaves,
    decideLeave,
    getNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    downloadLeaveDocument
} = require("../controllers/leaveController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const uploadDirectory = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDirectory)) fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDirectory),
    filename: (_req, file, callback) => {
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
        callback(null, `${Date.now()}-${safeName}`);
    }
});

const allowedTypes = {
    ".pdf": ["application/pdf"],
    ".jpg": ["image/jpeg"],
    ".jpeg": ["image/jpeg"],
    ".png": ["image/png"],
    ".doc": ["application/msword", "application/vnd.ms-office"],
    ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"]
};

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();
        if (!allowedTypes[extension]?.includes(file.mimetype)) {
            return callback(new Error("Only PDF, JPG, PNG, DOC and DOCX files are allowed"));
        }
        callback(null, true);
    }
});

const uploadSupportingDocument = (req, res, next) => {
    upload.single("document")(req, res, (error) => {
        if (!error) return next();
        const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        return res.status(statusCode).json({ message: error.message });
    });
};

router.post("/", authMiddleware, roleMiddleware("learner"), uploadSupportingDocument, applyLeave);
router.get("/mine", authMiddleware, roleMiddleware("learner"), getMyLeaves);
router.patch("/:id/cancel", authMiddleware, roleMiddleware("learner"), cancelLeave);
router.get("/", authMiddleware, roleMiddleware("admin", "trainer"), getLeaves);
router.get("/:id/document", authMiddleware, roleMiddleware("admin", "trainer", "learner"), downloadLeaveDocument);
router.patch("/:id/decision", authMiddleware, roleMiddleware("admin", "trainer"), decideLeave);
router.get("/notifications", authMiddleware, getNotifications);
router.patch("/notifications/read-all", authMiddleware, markAllNotificationsRead);
router.patch("/notifications/:id/read", authMiddleware, markNotificationRead);

module.exports = router;
