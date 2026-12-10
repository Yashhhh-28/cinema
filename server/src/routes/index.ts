import { Router } from 'express';
import { authRoutes } from './auth.routes';

export const api = Router();

api.use('/auth', authRoutes);
