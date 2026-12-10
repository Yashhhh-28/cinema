import { Router } from 'express';
import * as c from '../controllers/booking.controller';
import { authenticate } from '../middlewares/auth';

export const showSeatRoutes = Router();
showSeatRoutes.get('/:id/seats', authenticate, c.seatMap);
showSeatRoutes.post('/:id/locks', authenticate, c.lockSeats);
showSeatRoutes.delete('/:id/locks', authenticate, c.releaseLocks);

export const bookingRoutes = Router();
bookingRoutes.use(authenticate);
bookingRoutes.post('/', c.checkout);
bookingRoutes.get('/me', c.mine);
bookingRoutes.get('/:id', c.get);
bookingRoutes.post('/:id/cancel', c.cancel);
