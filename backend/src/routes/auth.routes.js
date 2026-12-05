import express from "express";
import { register, login } from "../controllers/auth.controller.js";
import { rateLimit } from "../middleware/rateLimit.middleware.js";

const router = express.Router();

router.post("/register", rateLimit(5,60,"r1:register"),register);
router.post("/login", rateLimit(5,60,"r1:login"),login);

export default router;