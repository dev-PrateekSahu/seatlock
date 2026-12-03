# SeatLock

A concurrent, multi-event ticket and seat-booking backend built with **Node.js**, **Express 5**, **PostgreSQL 18**, and **Redis 8**. SeatLock prevents double-bookings, seat hoarding, zombie bookings, and circular database deadlocks under parallel load using temporary Redis seat holds, strict PostgreSQL row-level locking, ACID transactions, RBAC, and custom Redis rate limiting.

## Tech Stack

- **Runtime & Framework:** Node.js (ES Modules, `>=20`), Express 5
- **Database:** PostgreSQL 18 (`pg` connection pool, ACID transactions, row-level locking, `TIMESTAMPTZ`)
- **Distributed Locking & Rate Limiting:** Redis 8 (`redis`)
- **Authentication & Authorization:** JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, RBAC (`USER`, `ORGANIZER`, `ADMIN`)
- **Infrastructure:** Docker & Docker Compose

---

## Architecture Highlights

### 1. Two-Layer Concurrency Control (Zero Double-Bookings)
Booking a seat follows a **Hold → Confirm** lifecycle so rapid lock contention is absorbed by Redis while PostgreSQL remains the source of truth:

1. **Layer 1 — Redis Atomic Seat Holds (`SET key value EX 60 NX`):**
   - Holding a seat acquires a 60-second temporary lock (`lock:event:<eventId>:seat:<seatCode>`).
   - `NX` guarantees only one concurrent request claims the hold; all competing requests immediately receive `409 Conflict` without opening a database transaction.
   - Holds auto-expire after 60 seconds if abandoned, or can be released manually via `DELETE`.
2. **Layer 2 — PostgreSQL Row Locks & Partial Unique Index:**
   - On confirmation, the server verifies Redis lock ownership and opens a guarded transaction (`BEGIN` / `COMMIT` / `ROLLBACK` inside `try/finally`).
   - `SELECT ... FROM events WHERE id = $1 FOR SHARE` allows multiple buyers to book different seats in parallel while serializing cleanly against an organizer calling `cancelEvent`.
   - `SELECT ... FROM seats ... FOR UPDATE` locks the target seat row so simultaneous confirm requests from the same user serialize safely.
   - Updating the seat (`status = 'BOOKED'`) and inserting the booking (`status = 'CONFIRMED'`) commit atomically, backed by a **partial unique index** (`unique_active_seat_booking`) on `bookings(seat_id) WHERE status = 'CONFIRMED'`.

### 2. Deadlock-Free Lock Hierarchy & Soft Cancellations
Every multi-row transaction follows a strict lock acquisition order (`events` → `bookings` → `seats`) to eliminate circular deadlocks (`40P01`):

- **Event Soft-Cancel (`PATCH /events/:id/cancel`):** Acquires `FOR UPDATE` on the event row (waiting for any in-flight `confirmSeat` holding `FOR SHARE`), marks the event `CANCELLED`, atomically cancels all `CONFIRMED` bookings, and resets seats to `AVAILABLE`—leaving zero zombie bookings while preserving audit history.
- **Buyer Self-Cancel (`DELETE /bookings/:bookingId`):** Locks only the booking row (`FOR UPDATE OF b`) before updating `bookings` and `seats`, matching `cancelEvent`'s lock direction so simultaneous buyer and organizer cancellations never deadlock.
- **Re-Booking Support:** Because `unique_active_seat_booking` indexes only `CONFIRMED` rows, cancelled seats can be booked again cleanly without hard-deleting past records.

### 3. Role-Based Access Control (RBAC) & Resource Ownership
- Three roles: `USER`, `ORGANIZER`, and `ADMIN`.
- Standard users apply for organizer privileges via `POST /organizer-requests`; admins review requests via `PATCH /organizer-requests/:id/review` inside an atomic transaction that updates both the request and user role, or directly change roles via `PATCH /users/:userId/role`.
- Event updates, event cancellations, and bulk seat generation enforce strict ownership checks (event creator or `ADMIN`).

### 4. Custom Redis Fixed-Window Rate Limiting
- Reusable Express middleware factory (`rateLimit(maxRequests, windowSeconds, prefix)`) built on atomic Redis `INCR`, `EXPIRE`, and `TTL`.
- **Authenticated routes** (`/events/:eventId/seats/:seatCode/hold`) track limits per user (`user:<userId>`).
- **Public auth routes** (`/auth/register`, `/auth/login`) track limits per IP (`ip:<ip>`).
- Exceeding the limit returns `429 Too Many Requests` with a `Retry-After` header and `retryAfterSeconds` in the response payload.

---

## Database Schema & Migrations

Ordered SQL migrations live in `sql/` and run automatically on fresh PostgreSQL Docker volumes:

1. **`sql/001_init.sql`**: Core relational tables (`users`, `events`, `seats`, `bookings`), status check constraints, partial unique index `unique_active_seat_booking`, and seed events (*Arijit Singh Live* and *IND vs AUS 3rd ODI* with seats `A1`–`A5`).
2. **`sql/002_rbac.sql`**: Adds `role` to `users`, `created_by` to `events`, and the `organizer_requests` approval workflow table.
3. **`sql/003_event_status.sql`**: Adds soft-cancel `status` (`ACTIVE` / `CANCELLED`) to `events`.
4. **`sql/004_event_date_timestamptz.sql`**: Migrates `events.event_date` to `TIMESTAMPTZ` to prevent local timezone drift.

---

## API Endpoints

### Health & Auth

| Method | Endpoint | Access | Rate Limit | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/` | Public | — | Basic service status check |
| `GET` | `/health` | Public | — | Verifies PostgreSQL (`SELECT 1`) and Redis (`PING`) connectivity |
| `POST` | `/auth/register` | Public | 5 req / 60s (IP) | Registers a new user with a `bcryptjs` password hash |
| `POST` | `/auth/login` | Public | 5 req / 60s (IP) | Authenticates credentials and returns a JWT |

### Users & Organizer Requests

| Method | Endpoint | Access | Rate Limit | Description |
| :--- | :--- | :---: | :---: | :--- |
| `POST` | `/organizer-requests` | `USER` | — | Submits a request to become an event organizer |
| `GET` | `/organizer-requests/me` | Bearer JWT | — | Lists the authenticated user's own organizer requests |
| `GET` | `/organizer-requests` | `ADMIN` | — | Lists organizer requests for admin review |
| `PATCH` | `/organizer-requests/:id/review` | `ADMIN` | — | Atomically approves or rejects a request and upgrades role |
| `PATCH` | `/users/:userId/role` | `ADMIN` | — | Directly updates a user's role |

### Events & Seats

| Method | Endpoint | Access | Rate Limit | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/events` | Public | — | Lists events (supports optional `?status=ACTIVE` or `?status=CANCELLED`) |
| `POST` | `/events` | `ORGANIZER`, `ADMIN` | — | Creates an upcoming event with a `TIMESTAMPTZ` date |
| `PATCH` | `/events/:id` | Owner, `ADMIN` | — | Partially updates event details |
| `PATCH` | `/events/:id/cancel` | Owner, `ADMIN` | — | Soft-cancels event and cascades booking/seat resets |
| `GET` | `/events/:eventId/seats` | Public | — | Returns event seats merged with live Redis hold status (`AVAILABLE`, `HELD`, `BOOKED`) |
| `POST` | `/events/:eventId/seats/generate` | Owner, `ADMIN` | — | Bulk-generates row/seat grid in a single `unnest` insert |
| `POST` | `/events/:eventId/seats/:seatCode/hold` | Bearer JWT | 5 req / 60s (User) | Acquires a 60-second atomic Redis hold on a seat |
| `DELETE` | `/events/:eventId/seats/:seatCode/hold` | Lock Owner | — | Releases the authenticated user's active hold |
| `POST` | `/events/:eventId/seats/:seatCode/confirm` | Lock Owner | — | Converts an active hold into a confirmed booking |

### Bookings

| Method | Endpoint | Access | Rate Limit | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/bookings/my` | Bearer JWT | — | Returns the logged-in user's booking history |
| `DELETE` | `/bookings/:bookingId` | Booking Owner | — | Atomically cancels an upcoming booking and frees the seat |

---

## Concurrency Stress Test (`scripts/test-race.js`)

`npm run test:race` runs 4 automated concurrency races against the live API, asserts exact PostgreSQL invariants (no double-bookings, no zombie bookings, no deadlocks), and cleans up its temporary test events afterward:

- **Race 1 (Hold Race):** 18 parallel `POST /hold` requests across users on `A1` → tests Redis `SET NX`.
- **Race 2 (Double-Confirm Race):** 15 parallel `POST /confirm` requests by the lock winner → tests PostgreSQL `FOR UPDATE` + partial unique index.
- **Race 3 (Confirm vs. CancelEvent):** 9 parallel confirms colliding with `PATCH /events/:id/cancel` → tests `FOR SHARE` vs. `FOR UPDATE` and verifies zero zombie bookings.
- **Race 4 (Self-Cancel vs. CancelEvent):** 9 parallel `DELETE /bookings/:bookingId` calls colliding with `PATCH /events/:id/cancel` → tests deadlock freedom and booking conservation.

### Sample Run Output

```text
$ npm run test:race
Loaded 9 DB users (organizer=7)

[PASS] Race 1 (Hold Race): 1 win (user 1), 17 blocked (409), 0 errors
[PASS] Race 2 (Double-Confirm Race): 1 booked (201), 14 rejected (409), DB confirmed=1
[PASS] Race 3 (Confirm vs CancelEvent): 0 committed & auto-cancelled, 9 blocked (409), 0 deadlocks, 0 zombies
[PASS] Race 4 (Self-Cancel vs CancelEvent): user=9, event=0, alreadyCancelled=0, 0 deadlocks

All 4 concurrency stress tests passed.
```

---

## Project Structure

```text
seatlock/
├── .dockerignore
├── .env.example
├── .gitignore
├── Dockerfile
├── README.md
├── docker-compose.yml
├── package.json
├── scripts/
│   └── test-race.js
├── sql/
│   ├── 001_init.sql
│   ├── 002_rbac.sql
│   ├── 003_event_status.sql
│   └── 004_event_date_timestamptz.sql
└── src/
    ├── index.js
    ├── config/
    │   ├── db.js
    │   └── redis.js
    ├── controllers/
    │   ├── auth.controller.js
    │   ├── booking.controller.js
    │   ├── event.controller.js
    │   ├── organizerRequest.controller.js
    │   ├── seat.controller.js
    │   └── user.controller.js
    ├── middleware/
    │   ├── auth.middleware.js
    │   └── rateLimit.middleware.js
    └── routes/
        ├── auth.routes.js
        ├── booking.routes.js
        ├── event.routes.js
        ├── organizerRequest.routes.js
        ├── seat.routes.js
        └── user.routes.js
```

---

## Setup & Running

### Prerequisites
- Docker & Docker Compose
- Node.js v20.6+ (for local development with native `--env-file` and `--watch`)

### Option 1: Full Stack with Docker Compose (Recommended)

```bash
git clone [https://github.com/dev-PrateekSahu/seatlock.git](https://github.com/dev-PrateekSahu/seatlock.git)
cd seatlock
cp .env.example .env
docker compose up --build
```

PostgreSQL automatically runs `sql/001`–`004` on first boot, and the API starts on `http://localhost:3000` once PostgreSQL and Redis pass health checks.

### Option 2: Local Development

```bash
git clone [https://github.com/dev-PrateekSahu/seatlock.git](https://github.com/dev-PrateekSahu/seatlock.git)
cd seatlock
npm install
cp .env.example .env

# Start only PostgreSQL and Redis in Docker
docker compose up -d postgres redis

# Start API with live reload
npm run dev
```

### Run the Concurrency Stress Test

With the server running on `http://localhost:3000`:

```bash
npm run test:race
```

---

## Planned Enhancements

- **Per-user active hold cap** using Redis Sorted Sets (`ZSET`) to prevent seat hoarding while auto-pruning expired holds.
- **Automated integration test suite** using Vitest and Supertest.
- **Request schema validation** using Zod.