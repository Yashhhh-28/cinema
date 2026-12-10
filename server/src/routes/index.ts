import { Router } from 'express';
import { authRoutes } from './auth.routes';
import { movieRoutes, screenRoutes, showRoutes, theatreRoutes } from './catalog.routes';

export const api = Router();

api.use('/auth', authRoutes);
api.use('/movies', movieRoutes);
api.use('/theatres', theatreRoutes);
api.use('/screens', screenRoutes);
api.use('/shows', showRoutes);
