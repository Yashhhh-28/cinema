import { Request, Response } from 'express';
import { config } from '../config';
import * as auth from '../services/auth.service';

const COOKIE = 'refreshToken';
const cookieOpts = {
  httpOnly: true,
  sameSite: 'strict',
  secure: config.cookieSecure,
  path: '/api/v1/auth',
} as const;

const send = (res: Response, status: number, { refreshToken, ...rest }: { refreshToken: string }) => {
  res.cookie(COOKIE, refreshToken, { ...cookieOpts, maxAge: 7 * 864e5 });
  res.status(status).json({ data: rest });
};

export const register = async (req: Request, res: Response) =>
  send(res, 201, await auth.register(auth.registerSchema.parse(req.body)));

export const login = async (req: Request, res: Response) =>
  send(res, 200, await auth.login(auth.loginSchema.parse(req.body)));

export const refresh = async (req: Request, res: Response) =>
  send(res, 200, await auth.refresh(req.cookies?.[COOKIE]));

export const logout = async (req: Request, res: Response) => {
  await auth.logout(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, cookieOpts);
  res.status(204).end();
};

export const me = async (req: Request, res: Response) => {
  res.json({ data: await auth.profile(req.user!.id) });
};
