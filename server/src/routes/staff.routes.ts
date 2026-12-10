import { Router } from 'express';
import * as c from '../controllers/staff.controller';
import { authenticate, requireRole } from '../middlewares/auth';

export const staffRoutes = Router();
staffRoutes.use(authenticate, requireRole('STAFF', 'ADMIN'));
staffRoutes.get('/shows/today', c.todaysShows);
staffRoutes.post('/verify', c.verify);
