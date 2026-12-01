import pool from "../config/db.js";
import redisClient from "../config/redis.js";

function parseEventId(rawId) {
    const eventId = Number(rawId);
    if (!Number.isInteger(eventId) || eventId <= 0) {
        return null;
    }
    return eventId;
}

export async function getSeats(req, res) {
    const eventId = parseEventId(req.params.eventId);
    if (!eventId) {
        return res.status(400).json({ error: "Invalid eventId" });
    }

    try {
        const eventCheck = await pool.query(
            "SELECT id FROM events WHERE id = $1",
            [eventId]
        );
        if (eventCheck.rows.length === 0) {
            return res.status(404).json({ error: "Event not found" });
        }

        const result = await pool.query(
            "SELECT id, event_id, seat_code, status FROM seats WHERE event_id = $1 ORDER BY id",
            [eventId]
        );
        const seats = result.rows;

        const availableSeats = seats.filter((seat) => seat.status === "AVAILABLE");
        if (availableSeats.length > 0) {
            const keys = availableSeats.map(
                (seat) => `lock:event:${eventId}:seat:${seat.seat_code}`
            );
            const lockValues = await redisClient.mGet(keys);

            availableSeats.forEach((seat, index) => {
                const heldBy = lockValues[index];
                if (heldBy) {
                    seat.status = "HELD";
                    seat.heldByUserId = Number(heldBy);
                }
            });
        }

        return res.status(200).json({ seats });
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

    const seatCode = req.params.seatCode;
    const userId = String(req.user.userId);

    try {
        const findResult = await pool.query(
            "SELECT id, event_id, seat_code, status FROM seats WHERE event_id = $1 AND seat_code = $2",
            [eventId, seatCode]
        );

        const mySeat = findResult.rows[0];
        if (!mySeat) {
            return res.status(404).json({ error: "Seat doesn't exist for this event" });
        }
        if (mySeat.status === "BOOKED") {
            return res.status(409).json({ error: "Seat is already booked for this event" });
        }

        const lockKey = `lock:event:${eventId}:seat:${seatCode}`;
        const lock = await redisClient.set(lockKey, userId, {
            EX: 60,
            NX: true,
        });

        if (!lock) {
            return res.status(409).json({ error: "Seat is already occupied by another user" });
        }

        return res.status(200).json({
            message: "Seat occupied for 60 seconds",
            eventId,
            seatCode,
            heldByUserId: req.user.userId,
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

    const seatCode = req.params.seatCode;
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

    const seatCode = req.params.seatCode;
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

    const client = await pool.connect();

    try {
        await client.query("BEGIN");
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
        await client.query("ROLLBACK");
        if (err.code === "23505") {
            return res.status(409).json({ error: "Seat already booked" });
        }
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        client.release();
    }
}