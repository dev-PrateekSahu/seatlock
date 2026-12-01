# SeatLock

A concurrent, multi-event ticket and seat-booking backend built with **Node.js**, **Express 5**, **PostgreSQL 18**, and **Redis 8**. SeatLock prevents double-bookings under parallel load using temporary Redis seat holds, PostgreSQL row-level locks, atomic transactions, and custom Redis rate limiting.

## Tech Stack

- **Runtime & Framework:** Node.js (ES Modules), Express 5
- **Database:** PostgreSQL 18 (`pg` connection pool, ACID transactions, row-level locking)
- **Distributed Locking & Rate Limiting:** Redis 8 (`redis`)
- **Authentication:** JSON Web Tokens (`jsonwebtoken`) & `bcryptjs`
- **Infrastructure:** Docker Compose

---

## Architecture Highlights

### 1. Two-Layer Concurrency Control (Zero Double-Bookings)
Booking a seat follows a **Hold → Confirm** lifecycle so rapid lock contention is absorbed by Redis while PostgreSQL remains the source of truth:

1. **Layer 1 — Redis Atomic Seat Holds (`SET key value EX 60 NX`):**
   - Holding a seat acquires a 60-second temporary lock (`lock:event:<eventId>:seat:<seatCode>`).
   - `NX` guarantees only one concurrent request claims the hold; all competing requests immediately receive `409 Conflict` without opening a database transaction.
   - Holds auto-expire after 60 seconds if abandoned, or can be released manually via `DELETE`.
2. **Layer 2 — PostgreSQL Row Locks & Partial Unique Index:**
   - On confirmation, the server verifies Redis lock ownership and opens a dedicated transaction (`BEGIN` / `COMMIT` / `ROLLBACK`).
   - `SELECT ... FROM seats ... FOR UPDATE` locks the seat row so simultaneous confirm requests from the same user serialize cleanly.
   - Updating the seat (`status = 'BOOKED'`) and inserting the booking (`status = 'CONFIRMED'`) commit atomically, enforced by a **partial unique index** (`unique_active_seat_booking`) on `bookings(seat_id) WHERE status = 'CONFIRMED'`.

### 2. Soft-Delete Cancellations & Re-Booking
- `DELETE /bookings/:bookingId` runs inside an atomic transaction using `SELECT ... FROM bookings WHERE id = $1 FOR UPDATE` to block duplicate cancellations.
- Bookings are soft-deleted (`status = 'CANCELLED'`) to preserve user history while resetting the seat to `AVAILABLE`.
- Because `unique_active_seat_booking` only applies to `CONFIRMED` rows, cancelled seats can be booked again cleanly without deleting past records.

### 3. Custom Redis Fixed-Window Rate Limiting
- Reusable Express middleware factory (`rateLimit(maxRequests, windowSeconds, prefix)`) built on atomic Redis `INCR`, `EXPIRE`, and `TTL`.
- **Authenticated routes** (`/hold`) track limits per user (`user:<userId>`).
- **Public auth routes** (`/register`, `/login`) track limits per IP (`ip:<ip>`).
- Exceeding the limit returns `429 Too Many Requests` with a standard `Retry-After` HTTP header and `retryAfterSeconds` in the response payload.

---

## Database Schema

Defined in `schema.sql` across 4 relational tables:

- **`users`**: User accounts with unique emails and `bcryptjs` password hashes.
- **`events`**: Shows/matches with title, venue, and date.
- **`seats`**: Per-event seats (`UNIQUE (event_id, seat_code)`) with `AVAILABLE` / `BOOKED` status constraints.
- **`bookings`**: Ticket records linking users and seats (`CONFIRMED` / `CANCELLED`) with the partial unique index `unique_active_seat_booking`.

Running `schema.sql` seeds 2 sample events (*Arijit Singh Live* and *IND vs AUS 3rd ODI*) with seats `A1`–`A5` each.

---

## API Endpoints

### Health & Auth

| Method | Endpoint | Auth | Rate Limit | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/health` | Public | — | Verifies API and Redis connectivity (`PING`) |
| `POST` | `/register` | Public | 5 req / 60s (IP) | Registers a new user with a hashed password |
| `POST` | `/login` | Public | 5 req / 60s (IP) | Authenticates credentials and returns a JWT |

### Events & Seats

| Method | Endpoint | Auth | Rate Limit | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/events` | Public | — | Lists all available events |
| `GET` | `/events/:eventId/seats` | Public | — | Returns event seats merged with live Redis hold status (`AVAILABLE`, `HELD`, `BOOKED`) |
| `POST` | `/events/:eventId/seats/:seatCode/hold` | Bearer JWT | 5 req / 60s (User) | Acquires a 60-second atomic Redis hold on a seat |
| `DELETE` | `/events/:eventId/seats/:seatCode/hold` | Bearer JWT | — | Releases the authenticated user's active hold |
| `POST` | `/events/:eventId/seats/:seatCode/confirm` | Bearer JWT | — | Converts an active hold into a confirmed booking |

### Bookings

| Method | Endpoint | Auth | Rate Limit | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/bookings/my` | Bearer JWT | — | Returns the logged-in user's booking history (`JOIN` across bookings, seats, and events) |
| `DELETE` | `/bookings/:bookingId` | Bearer JWT | — | Atomically cancels a user's own booking and frees the seat |

---

## Concurrency Stress Test (`test-race.js`)

`test-race.js` fires parallel HTTP requests with `Promise.all` to stress-test both concurrency layers back-to-back, then cancels the created booking so the seat returns to `AVAILABLE`:

- **Race 1 (Redis Lock Contention):** 5 authenticated users simultaneously send `POST /hold` for `Event 1, Seat A5`.
- **Race 2 (PostgreSQL Row Lock & Index Contention):** The winning user fires 5 simultaneous `POST /confirm` requests so all 5 pass the Redis check together and collide inside PostgreSQL.

### Sample Run Output

```text
$ node test-race.js
Setting up 5 test users...

--- Race 1: 5 users racing to HOLD Event 1, Seat A5 ---
200 (Won lock): 1
409 (Blocked):  4
Other:          0

--- Race 2: Winner (race_1796153017104_0@test.com) firing 5 simultaneous CONFIRM requests ---
201 (Booked):   1
409 (Rejected): 4
Other:          0

--- Cleanup: Cancelling booking #4 ---
Cleanup status: 200 (Booking cancelled)
```

---

## Project Structure

```text
seatlock/
├── .env.example
├── .gitignore
├── README.md
├── docker-compose.yml
├── package.json
├── schema.sql
├── test-race.js
└── src/
    ├── index.js
    ├── config/
    │   ├── db.js
    │   └── redis.js
    ├── controllers/
    │   ├── auth.controller.js
    │   ├── booking.controller.js
    │   ├── event.controller.js
    │   └── seat.controller.js
    ├── middleware/
    │   ├── auth.middleware.js
    │   └── rateLimit.middleware.js
    └── routes/
        ├── auth.routes.js
        ├── booking.routes.js
        ├── event.routes.js
        └── seat.routes.js
```

---

## Local Setup

### Prerequisites
- Node.js (v20.6+ for native `--env-file` and `--watch` support)
- Docker & Docker Compose

### 1. Clone and install dependencies
```bash
git clone [https://github.com/dev-${DB_USER}Sahu/seatlock.git](https://github.com/dev-${DB_USER}Sahu/seatlock.git)
cd seatlock
npm install
```

### 2. Configure environment variables
Copy the example file and fill in your local credentials:
```bash
cp .env.example .env
```

`.env.example` reference:
```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_local_password
DB_NAME=seatlock
REDIS_URL=redis://localhost:6379
JWT_SECRET=your_super_secret_jwt_key
```

### 3. Start PostgreSQL and Redis
```bash
docker compose up -d
```

### 4. Initialize the database schema & seed data
Replace `postgres` with your `DB_USER` from `.env` if you changed it:
```bash
docker exec -i seatlock-postgres psql -U postgres -d seatlock < schema.sql
```

### 5. Start the API server
```bash
npm run dev
```
The server starts on `http://localhost:3000`.

### 6. Run the concurrency stress test
With the server running in another terminal:
```bash
node test-race.js
```

---

## Planned Enhancements

- **Per-user active hold cap** using Redis Sorted Sets (`ZSET`) to prevent seat hoarding while auto-pruning expired holds.
- **Automated integration tests** using Vitest and Supertest.
- **Request schema validation** using Zod.