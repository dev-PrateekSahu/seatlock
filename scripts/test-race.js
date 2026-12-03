import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pool from "../src/config/db.js";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const createdEventIds = [];

async function api(method, path, token, body) {
    const headers = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        json = { raw: text };
    }
    return { status: res.status, body: json };
}

function signToken(user) {
    return jwt.sign(
        {
            userId: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
        },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );
}

async function createEventWithSeats(orgToken, title, rows, seatsPerRow) {
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const ev = await api("POST", "/events", orgToken, {
        title,
        venue: "Race Test Arena",
        event_date: futureDate,
    });
    assert.equal(ev.status, 201, `Create event failed: ${JSON.stringify(ev.body)}`);

    const eventId = ev.body.event.id;
    createdEventIds.push(eventId);

    const gen = await api("POST", `/events/${eventId}/seats/generate`, orgToken, {
        rows,
        seatsPerRow,
    });
    assert.equal(gen.status, 201, `Generate seats failed: ${JSON.stringify(gen.body)}`);

    return { eventId, seats: gen.body.seats };
}

async function cleanupTestEvents() {
    if (createdEventIds.length === 0) return;

    await pool.query(
        "DELETE FROM bookings WHERE seat_id IN (SELECT id FROM seats WHERE event_id = ANY($1::int[]))",
        [createdEventIds]
    );
    await pool.query("DELETE FROM seats WHERE event_id = ANY($1::int[])", [createdEventIds]);
    await pool.query("DELETE FROM events WHERE id = ANY($1::int[])", [createdEventIds]);
}

async function main() {
    if (!process.env.JWT_SECRET) {
        throw new Error("Run with: node --env-file=.env scripts/test-race.js");
    }

    // 0. Health check
    const health = await api("GET", "/health");
    assert.equal(health.status, 200, "Server /health check failed. Make sure the server is running.");

    // Sign tokens for existing DB users directly (avoids /auth/login rate limit & junk users)
    const { rows: dbUsers } = await pool.query(
        "SELECT id, name, email, role FROM users ORDER BY id ASC"
    );
    const organizer = dbUsers.find((u) => u.role === "ORGANIZER" || u.role === "ADMIN");

    assert.ok(organizer, "Need at least one ORGANIZER or ADMIN user in DB");
    assert.ok(dbUsers.length > 0, "Need at least one user in DB");

    const orgToken = signToken(organizer);
    const racers = dbUsers.map((user) => ({ user, token: signToken(user) }));

    console.log(`Loaded ${racers.length} DB users (organizer=${organizer.id})\n`);

    // =========================================================================
    // RACE 1: Parallel HOLD Requests on Seat A1 (Redis SET NX)
    // =========================================================================
    {
        const { eventId, seats } = await createEventWithSeats(orgToken, "Race 1 & 2", 1, 3);
        const seatA1 = seats.find((s) => s.seat_code === "A1");

        // 2 holds per user keeps each user at 4 total holds across all races (under 5/min limit)
        const TOTAL_HOLDS = racers.length * 2;
        const holdResults = await Promise.all(
            Array.from({ length: TOTAL_HOLDS }, (_, i) => {
                const racer = racers[i % racers.length];
                return api("POST", `/events/${eventId}/seats/A1/hold`, racer.token).then((r) => ({
                    ...r,
                    racer,
                }));
            })
        );

        const holdWins = holdResults.filter((r) => r.status === 200);
        const holdConflicts = holdResults.filter((r) => r.status === 409);
        const holdOther = holdResults.filter((r) => r.status !== 200 && r.status !== 409);

        assert.equal(holdWins.length, 1, `Expected 1 hold win, got ${holdWins.length}`);
        assert.equal(holdConflicts.length, TOTAL_HOLDS - 1, `Expected ${TOTAL_HOLDS - 1} conflicts`);
        assert.equal(holdOther.length, 0, `Unexpected hold responses: ${JSON.stringify(holdOther)}`);

        const winner = holdWins[0].racer;
        console.log(
            `[PASS] Race 1 (Hold Race): 1 win (user ${winner.user.id}), ${holdConflicts.length} blocked (409), 0 errors`
        );

        // =====================================================================
        // RACE 2: 15 Parallel CONFIRM Requests by Lock Winner (Postgres FOR UPDATE + Unique Index)
        // =====================================================================
        const TOTAL_CONFIRMS = 15;
        const confirmResults = await Promise.all(
            Array.from({ length: TOTAL_CONFIRMS }, () =>
                api("POST", `/events/${eventId}/seats/A1/confirm`, winner.token)
            )
        );

        const confirmWins = confirmResults.filter((r) => r.status === 201);
        const confirmConflicts = confirmResults.filter((r) => r.status === 409);
        const confirmOther = confirmResults.filter((r) => r.status !== 201 && r.status !== 409);

        assert.equal(confirmWins.length, 1, `Expected 1 booking, got ${confirmWins.length}`);
        assert.equal(confirmConflicts.length, TOTAL_CONFIRMS - 1, `Expected ${TOTAL_CONFIRMS - 1} conflicts`);
        assert.equal(confirmOther.length, 0, `Unexpected confirm responses: ${JSON.stringify(confirmOther)}`);

        const dbBookings = await pool.query(
            "SELECT COUNT(*) FROM bookings WHERE seat_id = $1 AND status = 'CONFIRMED'",
            [seatA1.id]
        );
        assert.equal(Number(dbBookings.rows[0].count), 1, "DB must have exactly 1 CONFIRMED booking");

        console.log(
            `[PASS] Race 2 (Double-Confirm Race): 1 booked (201), ${confirmConflicts.length} rejected (409), DB confirmed=1`
        );
    }

    // =========================================================================
    // RACE 3: Parallel CONFIRMs vs cancelEvent (FOR SHARE vs FOR UPDATE)
    // =========================================================================
    {
        const seatCount = Math.min(racers.length, 10);
        const { eventId, seats } = await createEventWithSeats(
            orgToken,
            "Race 3: Confirm vs Cancel",
            1,
            seatCount
        );

        const holds = await Promise.all(
            seats.map((s, i) =>
                api("POST", `/events/${eventId}/seats/${s.seat_code}/hold`, racers[i].token)
            )
        );
        const failedHolds = holds.filter((h) => h.status !== 200);
        assert.equal(
            failedHolds.length,
            0,
            `Pre-holds failed (${failedHolds.length}/${seats.length}): ${JSON.stringify(failedHolds)}`
        );

        const [cancelRes, ...confirmResults] = await Promise.all([
            api("PATCH", `/events/${eventId}/cancel`, orgToken),
            ...seats.map((s, i) =>
                api("POST", `/events/${eventId}/seats/${s.seat_code}/confirm`, racers[i].token)
            ),
        ]);

        assert.equal(cancelRes.status, 200, `cancelEvent failed: ${JSON.stringify(cancelRes.body)}`);

        const confirmedBeforeCancel = confirmResults.filter((r) => r.status === 201).length;
        const blockedByCancel = confirmResults.filter((r) => r.status === 409).length;
        const unexpected = confirmResults.filter((r) => r.status !== 201 && r.status !== 409);

        assert.equal(unexpected.length, 0, `Unexpected responses: ${JSON.stringify(unexpected)}`);
        assert.equal(
            cancelRes.body.cancelled_bookings,
            confirmedBeforeCancel,
            "Every booking committed before cancelEvent must be atomically cancelled"
        );

        const zombieRes = await pool.query(
            `SELECT COUNT(*) FROM bookings b
             JOIN seats s ON b.seat_id = s.id
             WHERE s.event_id = $1 AND b.status = 'CONFIRMED'`,
            [eventId]
        );
        const nonAvailRes = await pool.query(
            "SELECT COUNT(*) FROM seats WHERE event_id = $1 AND status != 'AVAILABLE'",
            [eventId]
        );
        assert.equal(Number(zombieRes.rows[0].count), 0, "Zombie CONFIRMED booking found");
        assert.equal(Number(nonAvailRes.rows[0].count), 0, "Non-AVAILABLE seat left on cancelled event");

        console.log(
            `[PASS] Race 3 (Confirm vs CancelEvent): ${confirmedBeforeCancel} committed & auto-cancelled, ${blockedByCancel} blocked (409), 0 deadlocks, 0 zombies`
        );
    }

    // =========================================================================
    // RACE 4: Parallel Self-Cancels vs cancelEvent (Deadlock Stress Test)
    // =========================================================================
    {
        const seatCount = Math.min(racers.length, 10);
        const { eventId, seats } = await createEventWithSeats(
            orgToken,
            "Race 4: Self-Cancel vs Cancel",
            1,
            seatCount
        );

        const bookings = [];
        for (let i = 0; i < seats.length; i++) {
            const s = seats[i];
            const token = racers[i].token;
            const h = await api("POST", `/events/${eventId}/seats/${s.seat_code}/hold`, token);
            assert.equal(h.status, 200, `Race 4 hold failed: ${JSON.stringify(h)}`);
            const c = await api("POST", `/events/${eventId}/seats/${s.seat_code}/confirm`, token);
            assert.equal(c.status, 201, `Race 4 confirm failed: ${JSON.stringify(c)}`);
            bookings.push({ id: c.body.booking.id, token });
        }

        const [eventCancelRes, ...userCancelResults] = await Promise.all([
            api("PATCH", `/events/${eventId}/cancel`, orgToken),
            ...bookings.map((b) => api("DELETE", `/bookings/${b.id}`, b.token)),
        ]);

        assert.equal(eventCancelRes.status, 200, `cancelEvent failed: ${JSON.stringify(eventCancelRes.body)}`);

        const userCancelled = userCancelResults.filter((r) => r.status === 200).length;
        const alreadyCancelled = userCancelResults.filter((r) => r.status === 409).length;
        const unexpected = userCancelResults.filter((r) => r.status !== 200 && r.status !== 409);

        assert.equal(unexpected.length, 0, `Possible deadlock/error: ${JSON.stringify(unexpected)}`);
        assert.equal(
            userCancelled + eventCancelRes.body.cancelled_bookings,
            seats.length,
            "Every booking must be cancelled by either buyer OR event cancel"
        );

        const remainingConfirmed = await pool.query(
            `SELECT COUNT(*) FROM bookings b
             JOIN seats s ON b.seat_id = s.id
             WHERE s.event_id = $1 AND b.status = 'CONFIRMED'`,
            [eventId]
        );
        const remainingBooked = await pool.query(
            "SELECT COUNT(*) FROM seats WHERE event_id = $1 AND status != 'AVAILABLE'",
            [eventId]
        );
        assert.equal(Number(remainingConfirmed.rows[0].count), 0);
        assert.equal(Number(remainingBooked.rows[0].count), 0);

        console.log(
            `[PASS] Race 4 (Self-Cancel vs CancelEvent): user=${userCancelled}, event=${eventCancelRes.body.cancelled_bookings}, alreadyCancelled=${alreadyCancelled}, 0 deadlocks`
        );
    }

    console.log("\nAll 4 concurrency stress tests passed.");
}

main()
    .catch((err) => {
        console.error("\n[FAIL] Concurrency test failed:", err);
        process.exitCode = 1;
    })
    .finally(async () => {
        try {
            await cleanupTestEvents();
        } catch (cleanupErr) {
            console.error("Cleanup warning:", cleanupErr);
        }
        await pool.end();
    });