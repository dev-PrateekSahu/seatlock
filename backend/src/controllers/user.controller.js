import pool from "../config/db.js";

export async function updateUserRole(req, res) {
    const targetUserId = Number(req.params.userId);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        return res.status(400).json({ error: "UserId is not valid" });
    }

    const { role: rawRole } = req.body ?? {};
    if (typeof rawRole !== "string") {
        return res.status(400).json({ error: "Selected Role is not valid" });
    }

    const newRole = rawRole.trim().toUpperCase();
    if (newRole !== "ADMIN" && newRole !== "USER" && newRole !== "ORGANIZER") {
        return res.status(400).json({ error: "Selected Role is not valid" });
    }

    if (targetUserId === req.user.userId) {
        return res.status(409).json({ error: "You can't change your own role" });
    }

    try {
        const findResult = await pool.query(
            `UPDATE users SET role = $1 WHERE id = $2 RETURNING id, name,email,role`,
            [newRole, targetUserId]
        );

        if (findResult.rows.length === 0) {
            return res.status(404).json({ error: "User doesn't exist" });
        }

        return res.status(200).json({ message: "User role updated", user: findResult.rows[0] });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}