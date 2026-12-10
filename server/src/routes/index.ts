import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { movieRoutes, screenRoutes, showRoutes, theatreRoutes } from './catalog.routes';
import { bookingRoutes, showSeatRoutes } from './booking.routes';
import { staffRoutes } from './staff.routes';
import { adminRoutes } from './admin.routes';

export const api = Router();

api.use('/auth', authRoutes);
api.use('/movies', movieRoutes);
api.use('/theatres', theatreRoutes);
api.use('/screens', screenRoutes);
api.use('/shows', showRoutes, showSeatRoutes);
api.use('/bookings', bookingRoutes);
api.use('/staff', staffRoutes);
api.use('/admin', adminRoutes);
