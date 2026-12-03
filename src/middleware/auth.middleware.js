import jwt from "jsonwebtoken";
import pool from "../config/db.js";

export function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Authorization token required" });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired token" });
    }
}

export function requireRole(...allowedRoles) {
    return async (req, res, next) => {
        if (!req.user?.userId) {
            return res.status(401).json({ error: "Authentication required" });
        }

        try {
            const result = await pool.query(
                "SELECT role FROM users WHERE id = $1",
                [req.user.userId]
            );

            if (result.rows.length === 0) {
                return res.status(401).json({ error: "User no longer exists" });
            }

            const currentRole = result.rows[0].role;
            req.user.role = currentRole;

            if (!allowedRoles.includes(currentRole)) {
                return res.status(403).json({
                    error: "Forbidden: insufficient permissions",
                });
            }

            next();
        } catch (err) {
            console.error("Role check error:", err);
            return res.status(500).json({ error: "Something went wrong" });
        }
    };
}