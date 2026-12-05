import pool from "../config/db.js";
import redisClient from "../config/redis.js";

const HOLD_TTL_SECONDS = 300; // 5 minutes
const MAX_BATCH_SEATS = 10;

function parseEventId(rawId) {
    const eventId = Number(rawId);
    if (!Number.isInteger(eventId) || eventId <= 0) {
        return null;
    }
    return eventId;
}

function parseSeatCode(rawCode) {
    if (typeof rawCode !== "string") {
        return null;
    }
    const seatCode = rawCode.trim().toUpperCase();
    return seatCode || null;
}

export async function getSeats(req, res) {
    const eventId = parseEventId(req.params.eventId);
    if (!eventId) {
        return res.status(400).json({ error: "Invalid eventId" });
    }

    try {
        const eventCheck = await pool.query(
            "SELECT id,status FROM events WHERE id = $1",
            [eventId]
        );
        if (eventCheck.rows.length === 0) {
            return res.status(404).json({ error: "Event not found" });
        }

        const eventStatus = eventCheck.rows[0].status;

        const result = await pool.query(
            "SELECT id, event_id, seat_code, status FROM seats WHERE event_id = $1 ORDER BY id",
            [eventId]
        );
        const seats = result.rows;

        const availableSeats = seats.filter((seat) => seat.status === "AVAILABLE");
        if (eventStatus === "ACTIVE" && availableSeats.length > 0) {
            const keys = availableSeats.map(
                (seat) => `lock:event:${eventId}:seat:${seat.seat_code}`
            );
            const lockValues = await redisClient.mGet(keys);

            const heldEntries = [];
            availableSeats.forEach((seat, index) => {
                const heldBy = lockValues[index];
                if (heldBy) {
                    heldEntries.push({
                        seat,
                        key: keys[index],
                        heldByUserId: Number(heldBy),
                    });
                }
            });

            if (heldEntries.length > 0) {
                const multi = redisClient.multi();
                heldEntries.forEach((entry) => {
                    multi.ttl(entry.key);
                });
                const ttls = await multi.exec();

                heldEntries.forEach((entry, index) => {
                    const remainingSeconds = Number(ttls[index]);
                    if (remainingSeconds > 0) {
                        entry.seat.status = "HELD";
                        entry.seat.heldByUserId = entry.heldByUserId;
                        entry.seat.ttl = remainingSeconds;
                    }
                });
            }
        }

        return res.status(200).json({ eventStatus, seats });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function holdSeat(req, res) {
    const eventId = parseEventId(req.params.eventId);
    if (!eventId) {
        return res.status(400).json({ error: "Invalid eventId" });
    }

    const seatCode = parseSeatCode(req.params.seatCode);
    if (!seatCode) {
        return res.status(400).json({ error: "Invalid seatCode" });
    }

    const userId = String(req.user.userId);

    try {
        const findResult = await pool.query(
            `SELECT s.id, s.event_id, s.seat_code, s.status,
                    e.status AS event_status, e.event_date
             FROM seats s
             JOIN events e ON s.event_id = e.id
             WHERE s.event_id = $1 AND s.seat_code = $2`,
            [eventId, seatCode]
        );

        const mySeat = findResult.rows[0];
        if (!mySeat) {
            return res.status(404).json({ error: "Seat doesn't exist for this event" });
        }
        if (mySeat.event_status === "CANCELLED") {
            return res.status(409).json({ error: "Event has been cancelled" });
        }
        if (new Date(mySeat.event_date) <= new Date()) {
            return res.status(409).json({ error: "Cannot hold seats for a past event" });
        }
        if (mySeat.status === "BOOKED") {
            return res.status(409).json({ error: "Seat is already booked for this event" });
        }

        const lockKey = `lock:event:${eventId}:seat:${seatCode}`;
        const lock = await redisClient.set(lockKey, userId, {
            EX: HOLD_TTL_SECONDS,
            NX: true,
        });

        if (!lock) {
            return res.status(409).json({ error: "Seat is already occupied by another user" });
        }

        return res.status(200).json({
            message: "Seat held for 5 minutes",
            eventId,
            seatCode,
            heldByUserId: req.user.userId,
            ttl: HOLD_TTL_SECONDS,
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function releaseHold(req, res) {
    const eventId = parseEventId(req.params.eventId);
    if (!eventId) {
        return res.status(400).json({ error: "Invalid eventId" });
    }

    const seatCode = parseSeatCode(req.params.seatCode);
    if (!seatCode) {
        return res.status(400).json({ error: "Invalid seatCode" });
    }

    const userId = String(req.user.userId);
    const lockKey = `lock:event:${eventId}:seat:${seatCode}`;

    try {
        const lockedBy = await redisClient.get(lockKey);

        if (!lockedBy) {
            return res.status(404).json({ error: "No active hold found for this seat" });
        }

        if (lockedBy !== userId) {
            return res.status(403).json({ error: "You can only release your own hold" });
        }

        await redisClient.del(lockKey);

        return res.status(200).json({
            message: "Hold released",
            eventId,
            seatCode,
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }
}

export async function confirmSeat(req, res) {
    const eventId = parseEventId(req.params.eventId);
    if (!eventId) {
        return res.status(400).json({ error: "Invalid eventId" });
    }

    const seatCode = parseSeatCode(req.params.seatCode);
    if (!seatCode) {
        return res.status(400).json({ error: "Invalid seatCode" });
    }

    const userId = req.user.userId;
    const lockKey = `lock:event:${eventId}:seat:${seatCode}`;

    try {
        const lockedBy = await redisClient.get(lockKey);

        if (!lockedBy) {
            return res.status(409).json({ error: "Hold expired or seat not held" });
        }

        if (lockedBy !== String(userId)) {
            return res.status(403).json({ error: "Seat is held by another user" });
        }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query("BEGIN");

        const eventResult = await client.query(
            "SELECT id, status, event_date FROM events WHERE id = $1 FOR SHARE",
            [eventId]
        );
        const myEvent = eventResult.rows[0];
        if (!myEvent) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Event not found" });
        }
        if (myEvent.status === "CANCELLED") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Event has been cancelled" });
        }
        if (new Date(myEvent.event_date) <= new Date()) {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Cannot book seats for a past event" });
        }

        const findResult = await client.query(
            "SELECT id,seat_code,status,event_id FROM seats WHERE seat_code = $1 AND event_id = $2 FOR UPDATE",
            [seatCode, eventId]
        );
        const mySeat = findResult.rows[0];
        if (!mySeat) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Seat doesn't exist for this event" });
        }

        if (mySeat.status === "BOOKED") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Seat already booked" });
        }

        const updateResult = await client.query(
            "UPDATE seats SET status = 'BOOKED' WHERE id = $1 RETURNING id, event_id, seat_code, status",
            [mySeat.id]
        );

        const bookingResult = await client.query(
            "INSERT INTO bookings (user_id, seat_id, status) VALUES ($1, $2, 'CONFIRMED') RETURNING id, user_id, seat_id, status, created_at",
            [userId, mySeat.id]
        );

        await client.query("COMMIT");

        try {
            await redisClient.del(lockKey);
        } catch (redisErr) {
            console.error("Redis lock cleanup failed:", redisErr);
        }

        return res.status(201).json({
            message: "Seat booked",
            booking: bookingResult.rows[0],
            seat: updateResult.rows[0],
        });
    } catch (err) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }
        if (err.code === "23505") {
            return res.status(409).json({ error: "Seat already booked" });
        }
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        if (client) {
            client.release();
        }
    }
}

export async function confirmSeatsBatch(req, res) {
    const eventId = parseEventId(req.params.eventId);
    if (!eventId) {
        return res.status(400).json({ error: "Invalid eventId" });
    }

    const rawSeatCodes = req.body?.seatCodes;
    if (!Array.isArray(rawSeatCodes) || rawSeatCodes.length === 0) {
        return res.status(400).json({ error: "seatCodes must be a non-empty array" });
    }

    const parsedCodes = [];
    for (const rawCode of rawSeatCodes) {
        const code = parseSeatCode(rawCode);
        if (!code) {
            return res.status(400).json({ error: "All seatCodes must be valid non-empty strings" });
        }
        parsedCodes.push(code);
    }

    const seatCodes = [...new Set(parsedCodes)].sort();
    if (seatCodes.length > MAX_BATCH_SEATS) {
        return res.status(400).json({
            error: `You can confirm at most ${MAX_BATCH_SEATS} seats at once`,
        });
    }

    const userId = req.user.userId;
    const lockKeys = seatCodes.map(
        (code) => `lock:event:${eventId}:seat:${code}`
    );

    try {
        const lockValues = await redisClient.mGet(lockKeys);

        for (let i = 0; i < seatCodes.length; i++) {
            const lockedBy = lockValues[i];
            if (!lockedBy) {
                return res.status(409).json({
                    error: `Hold expired or seat ${seatCodes[i]} is not held`,
                });
            }
            if (lockedBy !== String(userId)) {
                return res.status(403).json({
                    error: `Seat ${seatCodes[i]} is held by another user`,
                });
            }
        }
    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query("BEGIN");

        const eventResult = await client.query(
            "SELECT id, status, event_date FROM events WHERE id = $1 FOR SHARE",
            [eventId]
        );
        const myEvent = eventResult.rows[0];
        if (!myEvent) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Event not found" });
        }
        if (myEvent.status === "CANCELLED") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Event has been cancelled" });
        }
        if (new Date(myEvent.event_date) <= new Date()) {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Cannot book seats for a past event" });
        }

        const findResult = await client.query(
            `SELECT id, seat_code, status, event_id
             FROM seats
             WHERE event_id = $1 AND seat_code = ANY($2::text[])
             ORDER BY seat_code ASC
             FOR UPDATE`,
            [eventId, seatCodes]
        );

        if (findResult.rows.length !== seatCodes.length) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "One or more seats do not exist for this event" });
        }

        for (const seat of findResult.rows) {
            if (seat.status === "BOOKED") {
                await client.query("ROLLBACK");
                return res.status(409).json({ error: `Seat ${seat.seat_code} is already booked` });
            }
        }

        const seatIds = findResult.rows.map((seat) => seat.id);

        const updateResult = await client.query(
            `UPDATE seats
             SET status = 'BOOKED'
             WHERE id = ANY($1::int[])
             RETURNING id, event_id, seat_code, status`,
            [seatIds]
        );

        const bookingResult = await client.query(
            `INSERT INTO bookings (user_id, seat_id, status)
             SELECT $1, unnest($2::int[]), 'CONFIRMED'
             RETURNING id, user_id, seat_id, status, created_at`,
            [userId, seatIds]
        );

        await client.query("COMMIT");

        try {
            await redisClient.del(lockKeys);
        } catch (redisErr) {
            console.error("Redis lock cleanup failed:", redisErr);
        }

        return res.status(201).json({
            message: `${bookingResult.rows.length} seat(s) booked`,
            bookings: bookingResult.rows,
            seats: updateResult.rows,
        });
    } catch (err) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }
        if (err.code === "23505") {
            return res.status(409).json({ error: "One or more seats are already booked" });
        }
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        if (client) {
            client.release();
        }
    }
}

export async function generateSeats(req, res) {
    const eventId = parseEventId(req.params.eventId);
    if (!eventId) {
        return res.status(400).json({ error: "Invalid eventId" });
    }

    const rows = req.body?.rows;
    const seatsPerRow = req.body?.seatsPerRow;

    if (!Number.isInteger(rows) || rows < 1 || rows > 26) {
        return res.status(400).json({ error: "rows must be an integer between 1 and 26" });
    }
    if (!Number.isInteger(seatsPerRow) || seatsPerRow < 1 || seatsPerRow > 50) {
        return res.status(400).json({ error: "seatsPerRow must be an integer between 1 and 50" });
    }
    if (rows * seatsPerRow > 500) {
        return res.status(400).json({ error: "Cannot generate more than 500 seats per event" });
    }

    const seatCodes = [];
    for (let r = 0; r < rows; r++) {
        const rowLetter = String.fromCharCode(65 + r); // 65 = 'A'
        for (let s = 1; s <= seatsPerRow; s++) {
            seatCodes.push(`${rowLetter}${s}`);
        }
    }

    let client;

    try {
        client = await pool.connect();
        await client.query("BEGIN");

        const eventResult = await client.query(
            `SELECT id, created_by, status, event_date
             FROM events
             WHERE id = $1
             FOR UPDATE`,
            [eventId]
        );

        if (eventResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Event not found" });
        }

        const myEvent = eventResult.rows[0];

        if (myEvent.created_by !== req.user.userId && req.user.role !== "ADMIN") {
            await client.query("ROLLBACK");
            return res.status(403).json({ error: "You are not allowed to generate seats for this event" });
        }

        if (myEvent.status === "CANCELLED") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Cannot generate seats for a cancelled event" });
        }
        if (new Date(myEvent.event_date) <= new Date()) {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Cannot generate seats for a past event" });
        }

        const existingSeat = await client.query(
            "SELECT 1 FROM seats WHERE event_id = $1 LIMIT 1",
            [eventId]
        );
        if (existingSeat.rows.length > 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Seats have already been generated for this event" });
        }

        const insertResult = await client.query(
            `INSERT INTO seats (event_id, seat_code, status)
             SELECT $1, unnest($2::text[]), 'AVAILABLE'
             RETURNING id, event_id, seat_code, status`,
            [eventId, seatCodes]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            message: "Seats generated",
            count: insertResult.rowCount,
            seats: insertResult.rows,
        });
    } catch (err) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }
        if (err.code === "23505") {
            return res.status(409).json({ error: "Seats have already been generated for this event" });
        }
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        if (client) {
            client.release();
        }
    }
}