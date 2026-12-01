const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const EVENT_ID = 1;
const SEAT_CODE = "A5";
const USER_COUNT = 5;

const users = [];

console.log(`Setting up ${USER_COUNT} test users...`);

for (let i = 0; i < USER_COUNT; i++) {
    const email = `race_${Date.now()}_${i}@test.com`;
    const password = `test${i}@1234`;
    const name = `test${i}`;

    const regRes = await fetch(`${BASE_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
    });

    if (!regRes.ok) {
        const errData = await regRes.json();
        console.error(`Register failed for user ${i} (${regRes.status}):`, errData);
        process.exit(1);
    }

    const loginRes = await fetch(`${BASE_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    });

    const loginData = await loginRes.json();
    if (!loginRes.ok || !loginData.token) {
        console.error(`Login failed for user ${i} (${loginRes.status}):`, loginData);
        process.exit(1);
    }

    users.push({ email, token: loginData.token });
}

// Race 1: 5 users try to hold the exact same seat at the exact same time
console.log(`\n--- Race 1: ${USER_COUNT} users racing to HOLD Event ${EVENT_ID}, Seat ${SEAT_CODE} ---`);

const holdResults = await Promise.all(
    users.map(async (user) => {
        const res = await fetch(`${BASE_URL}/events/${EVENT_ID}/seats/${SEAT_CODE}/hold`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${user.token}`,
            },
        });
        const data = await res.json();
        return { user, status: res.status, data };
    })
);

let hold200 = 0;
let hold409 = 0;
let holdOther = 0;
let winner = null;

for (const result of holdResults) {
    if (result.status === 200) {
        hold200++;
        winner = result.user;
    } else if (result.status === 409) {
        hold409++;
    } else {
        holdOther++;
        console.log("Unexpected hold response:", result.status, result.data);
    }
}

console.log(`200 (Won lock): ${hold200}`);
console.log(`409 (Blocked):  ${hold409}`);
console.log(`Other:          ${holdOther}`);

if (!winner) {
    console.error("No user won the hold. Make sure the seat is AVAILABLE and try again.");
    process.exit(1);
}

// Race 2: Winner fires 5 simultaneous confirm requests (tests Postgres FOR UPDATE + unique index)
console.log(`\n--- Race 2: Winner (${winner.email}) firing 5 simultaneous CONFIRM requests ---`);

const confirmCalls = [];
for (let i = 0; i < 5; i++) {
    confirmCalls.push(
        fetch(`${BASE_URL}/events/${EVENT_ID}/seats/${SEAT_CODE}/confirm`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${winner.token}`,
            },
        }).then(async (res) => {
            const data = await res.json();
            return { status: res.status, data };
        })
    );
}

const confirmResults = await Promise.all(confirmCalls);

let confirm201 = 0;
let confirm409 = 0;
let confirmOther = 0;
let bookingId = null;

for (const result of confirmResults) {
    if (result.status === 201) {
        confirm201++;
        bookingId = result.data.booking.id;
    } else if (result.status === 409) {
        confirm409++;
    } else {
        confirmOther++;
        console.log("Unexpected confirm response:", result.status, result.data);
    }
}

console.log(`201 (Booked):   ${confirm201}`);
console.log(`409 (Rejected): ${confirm409}`);
console.log(`Other:          ${confirmOther}`);

// Cleanup: Cancel the booking so the seat returns to AVAILABLE
if (bookingId) {
    console.log(`\n--- Cleanup: Cancelling booking #${bookingId} ---`);
    const cancelRes = await fetch(`${BASE_URL}/bookings/${bookingId}`, {
        method: "DELETE",
        headers: {
            Authorization: `Bearer ${winner.token}`,
        },
    });
    const cancelData = await cancelRes.json();
    console.log(`Cleanup status: ${cancelRes.status} (${cancelData.message || cancelData.error})`);
}