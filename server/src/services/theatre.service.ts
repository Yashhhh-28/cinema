import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { pageArgs, paged, pageSchema } from '../lib/http';
import { seatLayout } from '../lib/seats';

export const theatreSchema = z.object({
  name: z.string().trim().min(1).max(190),
  city: z.string().trim().min(1).max(100),
  address: z.string().trim().min(1).max(190),
});

export const screenSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    rows: z.coerce.number().int().min(1).max(26),
    cols: z.coerce.number().int().min(1).max(40),
    premiumRows: z.coerce.number().int().min(0).default(0),
    reclinerRows: z.coerce.number().int().min(0).default(0),
  })
  .refine((s) => s.premiumRows + s.reclinerRows <= s.rows, {
    message: 'Premium + recliner rows cannot exceed total rows',
    path: ['premiumRows'],
  });

export const theatreQuery = pageSchema.extend({ city: z.string().optional() });

export async function list(q: z.infer<typeof theatreQuery>) {
  const where = q.city ? { city: q.city } : {};
  const [data, total] = await Promise.all([
    prisma.theatre.findMany({ where, orderBy: { name: 'asc' }, include: { screens: true }, ...pageArgs(q) }),
    prisma.theatre.count({ where }),
  ]);
  return paged(data, total, q);
}

export const get = (id: number) =>
  prisma.theatre.findUniqueOrThrow({ where: { id }, include: { screens: { orderBy: { name: 'asc' } } } });
export const create = (data: z.infer<typeof theatreSchema>) => prisma.theatre.create({ data });
export const update = (id: number, data: Partial<z.infer<typeof theatreSchema>>) =>
  prisma.theatre.update({ where: { id }, data });
export const remove = (id: number) => prisma.theatre.delete({ where: { id } });

export async function createScreen(theatreId: number, s: z.infer<typeof screenSchema>) {
  await prisma.theatre.findUniqueOrThrow({ where: { id: theatreId } });
  const seats = seatLayout(s.rows, s.cols, s.premiumRows, s.reclinerRows);
  return prisma.screen.create({
    data: { theatreId, name: s.name, totalSeats: seats.length, seats: { createMany: { data: seats } } },
  });
}

// layout is fixed after creation: changing it would orphan booked seats
export const renameScreen = (id: number, name: string) =>
  prisma.screen.update({ where: { id }, data: { name } });

export const screenSeats = (id: number) =>
  prisma.seat.findMany({ where: { screenId: id }, orderBy: [{ row: 'asc' }, { number: 'asc' }] });

export const removeScreen = (id: number) => prisma.screen.delete({ where: { id } });
