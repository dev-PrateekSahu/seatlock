import pool from "../config/db.js";

export async function getEvents(req, res) {
    const rawStatus = req.query.status;
    let statusFilter = null;

    if (rawStatus !== undefined) {
        if (typeof rawStatus !== "string") {
            return res
                .status(400)
                .json({ error: "Invalid status filter. Use ACTIVE or CANCELLED" });
        }
        statusFilter = rawStatus.trim().toUpperCase();
        if (statusFilter !== "ACTIVE" && statusFilter !== "CANCELLED") {
            return res
                .status(400)
                .json({ error: "Invalid status filter. Use ACTIVE or CANCELLED" });
        }
    }

    try {
        const result = statusFilter
            ? await pool.query(
                  "SELECT id, title, venue, event_date, created_by, created_at, status FROM events WHERE status = $1 ORDER BY event_date ASC",
                  [statusFilter]
              )
            : await pool.query(
                  "SELECT id, title, venue, event_date, created_by, created_at, status FROM events ORDER BY event_date ASC"
              );

        return res.status(200).json({ events: result.rows });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function createEvent(req, res) {
    const { title: rawTitle, venue: rawVenue, event_date } = req.body ?? {};

    if (
        typeof rawTitle !== "string" ||
        typeof rawVenue !== "string" ||
        typeof event_date !== "string"
    ) {
        return res.status(400).json({ error: "title, venue, and event_date must be strings" });
    }

    const title = rawTitle.trim();
    const venue = rawVenue.trim();

    if (!title || !venue || !event_date.trim()) {
        return res.status(400).json({ error: "Require title, venue and event date" });
    }

    const parsedDate = new Date(event_date);
    if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: "Invalid event_date" });
    }
    if (parsedDate <= new Date()) {
        return res.status(400).json({ error: "event_date must be in the future" });
    }

    try {
        const insertEvent = await pool.query(
            `INSERT INTO events (title, venue, event_date, created_by) VALUES ($1,$2,$3,$4) RETURNING id, title, venue, event_date, created_by, created_at, status`,
            [title, venue, parsedDate.toISOString(), req.user.userId]
        );
        return res.status(201).json({ message: "Event created", event: insertEvent.rows[0] });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function updateEvent(req, res) {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
        return res.status(400).json({ error: "Event doesn't exist" });
    }

    const rawTitle = req.body?.title;
    const rawVenue = req.body?.venue;
    const rawDate = req.body?.event_date;

    if (rawTitle === undefined && rawVenue === undefined && rawDate === undefined) {
        return res.status(400).json({ error: "Require atleast title, venue and event date" });
    }

    let title;
    if (rawTitle !== undefined) {
        if (typeof rawTitle !== "string" || !rawTitle.trim()) {
            return res.status(400).json({ error: "title must be a non-empty string" });
        }
        title = rawTitle.trim();
    }

    let venue;
    if (rawVenue !== undefined) {
        if (typeof rawVenue !== "string" || !rawVenue.trim()) {
            return res.status(400).json({ error: "venue must be a non-empty string" });
        }
        venue = rawVenue.trim();
    }

    let parsedDateIso;
    if (rawDate !== undefined) {
        if (typeof rawDate !== "string" || !rawDate.trim()) {
            return res.status(400).json({ error: "Invalid event_date" });
        }
        const parsedDate = new Date(rawDate);
        if (Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({ error: "Invalid event_date" });
        }
        if (parsedDate <= new Date()) {
            return res.status(400).json({ error: "event_date must be in the future" });
        }
        parsedDateIso = parsedDate.toISOString();
    }

    try {
        const findEvent = await pool.query(
            `SELECT id, title, venue, event_date, created_by, status FROM events WHERE id = $1`,
            [eventId]
        );
        if (findEvent.rows.length === 0) {
            return res.status(404).json({ error: "No event exist" });
        }
        const myEvent = findEvent.rows[0];
        if (myEvent.created_by !== req.user.userId && req.user.role !== "ADMIN") {
            return res.status(403).json({ error: "You are not allowed to change this event" });
        }
        if (myEvent.status === "CANCELLED") {
            return res.status(409).json({ error: "Cannot update a cancelled event" });
        }
        let nextTitle = myEvent.title,
            nextVenue = myEvent.venue,
            nextDate = myEvent.event_date;
        if (title) nextTitle = title;
        if (venue) nextVenue = venue;
        if (parsedDateIso) nextDate = parsedDateIso;

        const updateEvent = await pool.query(
            `UPDATE events SET title = $1, venue = $2, event_date = $3 WHERE id = $4 RETURNING id, title, venue, event_date, created_by, created_at,status`,
            [nextTitle, nextVenue, nextDate, eventId]
        );
        return res.status(200).json({ message: "Event updated", event: updateEvent.rows[0] });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function cancelEvent(req, res) {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
        return res.status(400).json({ error: "Invalid event ID" });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query("BEGIN");

        const findEvent = await client.query(
            `SELECT id, title, event_date, created_by, status
             FROM events
             WHERE id = $1
             FOR UPDATE`,
            [eventId]
        );

        if (findEvent.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Event not found" });
        }

        const myEvent = findEvent.rows[0];

        if (myEvent.created_by !== req.user.userId && req.user.role !== "ADMIN") {
            await client.query("ROLLBACK");
            return res.status(403).json({ error: "You are not allowed to cancel this event" });
        }

        if (myEvent.status === "CANCELLED") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Event is already cancelled" });
        }

        if (new Date(myEvent.event_date) <= new Date()) {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Cannot cancel a past event" });
        }

        const cancelledEvent = await client.query(
            `UPDATE events
             SET status = 'CANCELLED'
             WHERE id = $1
             RETURNING id, title, venue, event_date, created_by, status, created_at`,
            [eventId]
        );

        const cancelledBookings = await client.query(
            `UPDATE bookings
             SET status = 'CANCELLED'
             WHERE status = 'CONFIRMED'
               AND seat_id IN (SELECT id FROM seats WHERE event_id = $1)
             RETURNING id`,
            [eventId]
        );

        await client.query(
            `UPDATE seats
             SET status = 'AVAILABLE'
             WHERE event_id = $1 AND status = 'BOOKED'`,
            [eventId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Event cancelled",
            event: cancelledEvent.rows[0],
            cancelled_bookings: cancelledBookings.rowCount,
        });
    } catch (err) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        if (client) {
            client.release();
        }
    }
}