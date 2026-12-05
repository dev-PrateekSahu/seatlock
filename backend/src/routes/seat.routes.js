import express from "express";
import { requireAuth,requireRole } from "../middleware/auth.middleware.js";
import { getSeats, holdSeat, confirmSeat,releaseHold ,generateSeats} from "../controllers/seat.controller.js";
import { rateLimit } from "../middleware/rateLimit.middleware.js";

const router = express.Router({mergeParams: true});

router.get("/", getSeats);
router.post("/:seatCode/hold", requireAuth, rateLimit(5,60,"r1:hold"),holdSeat);
router.delete("/:seatCode/hold",requireAuth,releaseHold)
router.post("/:seatCode/confirm", requireAuth, confirmSeat);
router.post("/generate", requireAuth, requireRole("ORGANIZER", "ADMIN"), generateSeats);

export default router;