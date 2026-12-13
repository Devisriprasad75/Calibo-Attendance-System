
const jwt = require("jsonwebtoken");
const db = require("../config/db");

/**
 * Create JWT authentication middleware backed by the given DB client.
 */
const createAuthMiddleware = (dbClient = db) => async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Access denied. Token required."
            });
        }

        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Re-verify active status and role against DB so deactivated accounts lose access immediately
        const [users] = await dbClient.execute(
            "SELECT user_id, role, is_active FROM users WHERE user_id = ?",
            [decoded.user_id]
        );

        if (users.length === 0 || !users[0].is_active) {
            return res.status(403).json({
                message: "Your account is inactive or no longer exists."
            });
        }

        req.user = {
            ...decoded,
            user_id: users[0].user_id,
            role: users[0].role
        };

        next();
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
};

const authMiddleware = createAuthMiddleware();
authMiddleware.createAuthMiddleware = createAuthMiddleware;

module.exports = authMiddleware;
