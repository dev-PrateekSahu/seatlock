import pool from "../config/db.js";

export async function getEvents(req, res) {
    try {
        const result = await pool.query(
            "SELECT id, title, venue, event_date, created_at FROM events ORDER BY event_date ASC"
        );
        return res.status(200).json({ events: result.rows });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}