import express from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { getSeats, holdSeat, confirmSeat,releaseHold } from "../controllers/seat.controller.js";

const router = express.Router({mergeParams: true});

router.get("/", getSeats);
router.post("/:seatCode/hold", requireAuth, holdSeat);
router.delete("/:seatCode/hold",requireAuth,releaseHold)
router.post("/:seatCode/confirm", requireAuth, confirmSeat);

export default router;