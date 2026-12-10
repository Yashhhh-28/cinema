import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { Role } from '@prisma/client';
import { config } from '../config';
import { AppError } from '../lib/http';

declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: number; role: Role };
  }
}

export const authenticate: RequestHandler = (req, _res, next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
  try {
    const p = jwt.verify(token, config.accessSecret) as jwt.JwtPayload;
    req.user = { id: Number(p.sub), role: p.role };
  } catch {
    throw new AppError(401, 'Invalid or expired token', 'UNAUTHORIZED');
  }
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    next();
  };

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === 'test' ? 10_000 : 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts, try again later' } },
});
