import { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/http';

export const notFoundHandler: RequestHandler = (req, res) => {
  res
    .status(404)
    .json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
};

const prismaMap: Record<string, [number, string, string]> = {
  P2002: [409, 'CONFLICT', 'Resource already exists or is already taken'],
  P2003: [409, 'IN_USE', 'Resource is referenced by other records'],
  P2025: [404, 'NOT_FOUND', 'Resource not found'],
  P2034: [409, 'CONFLICT', 'Concurrent update, please retry'],
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
  } else if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    });
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && prismaMap[err.code]) {
    const [status, code, message] = prismaMap[err.code];
    res.status(status).json({ error: { code, message } });
  } else if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'BAD_JSON', message: 'Malformed JSON body' } });
  } else {
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Internal server error' } });
  }
};
