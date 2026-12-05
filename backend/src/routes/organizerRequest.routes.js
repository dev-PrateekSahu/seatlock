import { Router } from "express";
import {applyForOrganizer,getMyRequests,listRequests,reviewRequest} from "../controllers/organizerRequest.controller.js";
import {requireAuth,requireRole} from '../middleware/auth.middleware.js';

const router = Router();

router.post('/',requireAuth,requireRole('USER'),applyForOrganizer);
router.get('/me',requireAuth,getMyRequests);
router.get('/',requireAuth,requireRole('ADMIN'),listRequests);
router.patch('/:id/review',requireAuth,requireRole('ADMIN'),reviewRequest);

export default router;