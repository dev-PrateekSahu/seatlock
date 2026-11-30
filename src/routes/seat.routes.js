import express from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { getSeats, holdSeat, confirmSeat } from "../controllers/seat.controller.js";

const router = express.Router();

router.get("/", getSeats);
router.post("/:seatCode/hold", requireAuth, holdSeat);
router.post("/:seatCode/confirm", requireAuth, confirmSeat);

export default router;