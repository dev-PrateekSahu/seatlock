import { Router } from 'express';
import {getMyBookings,cancelBookings} from '../controllers/booking.controller.js';
import {requireAuth} from '../middleware/auth.middleware.js';

const router = Router();

router.get('/my',requireAuth,getMyBookings);
router.delete('/:bookingId',requireAuth,cancelBookings);

export default router;