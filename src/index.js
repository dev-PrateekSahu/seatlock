import express from "express";
import redisClient from "./config/redis.js";
import authRoutes from "./routes/auth.routes.js";
import seatRoutes from "./routes/seat.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import eventRoutes from "./routes/event.routes.js";

const app = express();
app.use(express.json());

app.get("/health", async (req, res) => {
    const redisReply = await redisClient.ping();
    return res.status(200).json({ status: "ok", redis: redisReply });
});

app.use("/", authRoutes);
app.use("/events",eventRoutes);
app.use("/events/:eventId/seats", seatRoutes);
app.use("/bookings", bookingRoutes);

app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});