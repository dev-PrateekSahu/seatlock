import { Router } from "express";
import { updateUserRole } from "../controllers/user.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.middleware.js";

const router = Router();

router.patch('/:userId/role',requireAuth,requireRole('ADMIN'),updateUserRole);

export default router;