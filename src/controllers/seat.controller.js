import pool from "../config/db.js";
import redisClient from "../config/redis.js";

export async function getSeats(req, res) {
    const result = await pool.query("SELECT * FROM seats ORDER BY id");
    const seats = result.rows;

    for (const seat of seats) {
        if (seat.status === "AVAILABLE") {
            const lockedBy = await redisClient.get(`lock:seat:${seat.seat_code}`);
            if (lockedBy) {
                seat.status = "HELD";
                seat.heldBy = lockedBy;
            }
        }
    }

    return res.status(200).json({ seats });
}

export async function holdSeat(req, res) {
    const userName = req.user.email;
    const seatCode = req.params.seatCode;

    const findResult = await pool.query(
        "SELECT * FROM seats WHERE seat_code = $1",
        [seatCode]
    );

    const mySeat = findResult.rows[0];

    if (!mySeat) {
        return res.status(404).json({ error: "seat doesn't exist" });
    }

    if (mySeat.status === "BOOKED") {
        return res.status(409).json({ error: "seat is already booked" });
    }

    const lockKey = `lock:seat:${seatCode}`;
    const lock = await redisClient.set(lockKey, userName, {
        EX: 60,
        NX: true,
    });

    if (!lock) {
        return res.status(409).json({ error: "Seat is already occupied by another user" });
    }

    return res.status(200).json({
        message: "Seat occupied for 60 seconds",
        heldBy: userName,
    });
}

export async function confirmSeat(req, res) {
    const seatCode = req.params.seatCode;
    const userName = req.user.email;

    const lockKey = `lock:seat:${seatCode}`;
    const lockedBy = await redisClient.get(lockKey);

    if (!lockedBy) {
        return res.status(409).json({ error: "Hold expired or seat not held" });
    }

    if (lockedBy !== userName) {
        return res.status(403).json({ error: "Seat is held by another user" });
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const findResult = await client.query(
            "SELECT * FROM seats WHERE seat_code = $1 FOR UPDATE",
            [seatCode]
        );
        const mySeat = findResult.rows[0];

        if (!mySeat) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Seat does not exist" });
        }

        if (mySeat.status === "BOOKED") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Seat already booked" });
        }

        const updateResult = await client.query(
            "UPDATE seats SET status = $1, booked_by = $2 WHERE seat_code = $3 RETURNING *",
            ["BOOKED", userName, seatCode]
        );

        await client.query("COMMIT");
        await redisClient.del(lockKey);

        return res.status(200).json({ message: "Seat booked", seat: updateResult.rows[0] });
    } catch (err) {
        await client.query("ROLLBACK");
        console.error(err);
        return res.status(500).json({ error: "Something went wrong" });
    } finally {
        client.release();
    }
}