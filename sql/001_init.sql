DROP TABLE IF EXISTS bookings, seats, events, users CASCADE;

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    venue VARCHAR(150) NOT NULL,
    event_date TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE seats (
    id SERIAL PRIMARY KEY,
    event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    seat_code VARCHAR(10) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
        CHECK (status IN ('AVAILABLE', 'BOOKED')),
    UNIQUE (event_id, seat_code)
);

CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    seat_id INT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED'
        CHECK (status IN ('CONFIRMED', 'CANCELLED')),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE UNIQUE INDEX unique_active_seat_booking
ON bookings (seat_id)
WHERE status = 'CONFIRMED';

INSERT INTO events (title, venue, event_date) VALUES
    ('Arijit Singh Live', 'DY Patil Stadium, Mumbai', '2026-12-20 19:00:00'),
    ('IND vs AUS 3rd ODI', 'M. Chinnaswamy Stadium, Bengaluru', '2026-12-28 13:30:00');

INSERT INTO seats (event_id, seat_code) VALUES
    (1, 'A1'), (1, 'A2'), (1, 'A3'), (1, 'A4'), (1, 'A5'),
    (2, 'A1'), (2, 'A2'), (2, 'A3'), (2, 'A4'), (2, 'A5');