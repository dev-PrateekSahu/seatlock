import { Router } from 'express';
import {getMyBookings} from '../controllers/booking.controller.js';
import {requireAuth} from '../middleware/auth.middleware.js';

const router = Router();

router.get('/my',requireAuth,getMyBookings);

export default router;