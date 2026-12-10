import { Router } from 'express';
import * as c from '../controllers/auth.controller';
import { authenticate, authLimiter } from '../middlewares/auth';

export const authRoutes = Router();

authRoutes.post('/register', authLimiter, c.register);
authRoutes.post('/login', authLimiter, c.login);
authRoutes.post('/refresh', c.refresh);
authRoutes.post('/logout', c.logout);
authRoutes.get('/me', authenticate, c.me);
