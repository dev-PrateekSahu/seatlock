import express from "express";
import redisClient from "./config/redis.js";
import authRoutes from "./routes/auth.routes.js";
import seatRoutes from "./routes/seat.routes.js";

const app = express();
app.use(express.json());

app.get("/health", async (req, res) => {
    const redisReply = await redisClient.ping();
    return res.status(200).json({ status: "ok", redis: redisReply });
});

app.use("/", authRoutes);
app.use("/seats", seatRoutes);

app.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});