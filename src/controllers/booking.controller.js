import pool from "../config/db.js";

export async function getMyBookings(req, res) {
    const userId = req.user.userId;

    try {
        const result = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.status AS booking_status,
                b.created_at AS booked_at,
                s.id AS seat_id,
                s.seat_code,
                e.id AS event_id,
                e.title AS event_title,
                e.venue,
                e.event_date
             FROM bookings b
             JOIN seats s ON b.seat_id = s.id
             JOIN events e ON s.event_id = e.id
             WHERE b.user_id = $1
             ORDER BY b.created_at DESC`,
            [userId]
        );

        return res.status(200).json({ bookings: result.rows });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}