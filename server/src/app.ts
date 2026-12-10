import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config } from './config';
import { api } from './routes';
import { errorHandler, notFoundHandler } from './middlewares/error';

export const app = express();

app.set('trust proxy', 1); // behind nginx in docker: rate limiter needs the real client IP
app.use(helmet());
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api/v1', api);
app.use(notFoundHandler);
app.use(errorHandler);
