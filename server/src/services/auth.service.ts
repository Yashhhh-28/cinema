import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { AppError } from '../lib/http';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72), // bcrypt ignores bytes past 72
});
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const publicUser = { id: true, name: true, email: true, role: true, createdAt: true } as const;

const tokens = (u: User) => ({
  accessToken: jwt.sign({ sub: String(u.id), role: u.role }, config.accessSecret, { expiresIn: '15m' }),
  refreshToken: jwt.sign({ sub: String(u.id), v: u.tokenVersion }, config.refreshSecret, { expiresIn: '7d' }),
});

const session = (u: User) => ({
  user: { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt },
  ...tokens(u),
});

export async function register(input: z.infer<typeof registerSchema>) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    return session(
      await prisma.user.create({ data: { name: input.name, email: input.email, passwordHash } }),
    );
  } catch (e) {
    if ((e as { code?: string }).code === 'P2002')
      throw new AppError(409, 'Email already registered', 'EMAIL_TAKEN');
    throw e;
  }
}

export async function login({ email, password }: z.infer<typeof loginSchema>) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  return session(user);
}

async function userFromRefresh(token: string | undefined) {
  if (!token) return null;
  try {
    const p = jwt.verify(token, config.refreshSecret) as jwt.JwtPayload;
    const user = await prisma.user.findUnique({ where: { id: Number(p.sub) } });
    return user && user.tokenVersion === p.v ? user : null;
  } catch {
    return null;
  }
}

export async function refresh(token: string | undefined) {
  const user = await userFromRefresh(token);
  if (!user) throw new AppError(401, 'Invalid refresh token', 'UNAUTHORIZED');
  return session(user);
}

/** Revokes every refresh token of the user (all devices). */
export async function logout(token: string | undefined) {
  const user = await userFromRefresh(token);
  if (user) await prisma.user.update({ where: { id: user.id }, data: { tokenVersion: { increment: 1 } } });
}

export const profile = (id: number) => prisma.user.findUniqueOrThrow({ where: { id }, select: publicUser });
