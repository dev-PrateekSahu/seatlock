import { Router } from "express";
import { getEvents, createEvent, updateEvent, cancelEvent } from "../controllers/event.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", getEvents);
router.post("/", requireAuth, requireRole("ORGANIZER", "ADMIN"), createEvent);
router.patch("/:id", requireAuth, requireRole("ORGANIZER", "ADMIN"), updateEvent);
router.patch("/:id/cancel", requireAuth, requireRole("ORGANIZER", "ADMIN"), cancelEvent);

export default router;