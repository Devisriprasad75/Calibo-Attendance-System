/**
 * Lightweight security headers and in-memory IP rate limiter.
 */

const securityHeaders = (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
};

const createRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 30, message = "Too many requests. Please try again later." } = {}) => {
    const hits = new Map();

    return (req, res, next) => {
        if (process.env.NODE_ENV === "test") return next();

        const key = req.ip || req.headers["x-forwarded-for"] || "unknown";
        const now = Date.now();
        const entry = hits.get(key);

        if (!entry || now > entry.resetAt) {
            hits.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }

        if (entry.count >= max) {
            const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader("Retry-After", String(retryAfterSeconds));
            return res.status(429).json({ message });
        }

        entry.count += 1;
        return next();
    };
};

module.exports = { securityHeaders, createRateLimiter };
