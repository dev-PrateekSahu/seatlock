import express from "express";
import cors from "cors";
import pool from "./config/db.js";
import redisClient from "./config/redis.js";
import authRoutes from "./routes/auth.routes.js";
import seatRoutes from "./routes/seat.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import eventRoutes from "./routes/event.routes.js";
import userRoutes from "./routes/user.routes.js";
import organizerRequestRoutes from './routes/organizerRequest.routes.js';

if (!process.env.JWT_SECRET) {
    throw new Error("Missing required JWT_SECRET environment variable");
}

const app = express();
app.set("trust proxy", 1);

let allowedOrigins = ["http://localhost:5173"];
if (process.env.CORS_ORIGIN) {
    allowedOrigins = process.env.CORS_ORIGIN
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean);
}

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                callback(null, true);
            } else {
                callback(null, false);
            }
        },
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);

app.use(express.json());

app.get("/", (req, res) => {
    return res.status(200).json({ service: "SeatLock API", status: "running" });
});

app.get("/health", async (req, res) => {
    try {
        const [redisReply] = await Promise.all([
            redisClient.ping(),
            pool.query("SELECT 1"),
        ]);
        return res.status(200).json({ status: "ok", db: "ok", redis: redisReply });
    } catch (err) {
        console.error("Health check failed:", err);
        return res.status(503).json({ status: "error" });
    }
});

app.use("/auth", authRoutes);
app.use("/events", eventRoutes);
app.use("/events/:eventId/seats", seatRoutes);
app.use("/bookings", bookingRoutes);
app.use('/users',userRoutes);
app.use('/organizer-requests',organizerRequestRoutes);

app.use((req, res) => {
    return res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Invalid JSON body" });
    }
    console.error(err);
    return res.status(500).json({ error: "Something went wrong" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});