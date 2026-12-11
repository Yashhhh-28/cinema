import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, dayRange, notFound, optionalDate, pageArgs, paged, pageSchema } from '../lib/http';

export const showSchema = z.object({
  movieId: z.coerce.number().int().positive(),
  screenId: z.coerce.number().int().positive(),
  startTime: z.coerce.date(),
  basePrice: z.coerce.number().positive().max(100000),
});

export const showQuery = pageSchema.extend({
  movieId: z.coerce.number().int().positive().optional(),
  theatreId: z.coerce.number().int().positive().optional(),
  city: z.string().optional(),
  date: optionalDate,
  upcoming: z.enum(['true', 'false']).optional(),
});

export const showInclude = {
  movie: true,
  screen: { select: { id: true, name: true, totalSeats: true, theatre: true } },
} satisfies Prisma.ShowInclude;

export async function list(q: z.infer<typeof showQuery>) {
  const where: Prisma.ShowWhereInput = {
    ...(q.movieId && { movieId: q.movieId }),
    ...((q.theatreId || q.city) && {
      screen: {
        ...(q.theatreId && { theatreId: q.theatreId }),
        ...(q.city && { theatre: { city: q.city } }),
      },
    }),
    startTime: {
      ...(q.date && dayRange(q.date)),
      ...(q.upcoming === 'true' && { gt: new Date() }),
    },
  };
  const [data, total] = await Promise.all([
    prisma.show.findMany({ where, include: showInclude, orderBy: { startTime: 'asc' }, ...pageArgs(q) }),
    prisma.show.count({ where }),
  ]);
  return paged(data, total, q);
}

export const get = (id: number) => prisma.show.findUniqueOrThrow({ where: { id }, include: showInclude });

/** Writes a show; the screen row lock serialises concurrent writes to one screen so overlaps can't slip in. */
async function save(data: z.infer<typeof showSchema>, id?: number) {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      unknown[]
    >`SELECT screen_id FROM screen WHERE screen_id = ${data.screenId} FOR UPDATE`;
    if (!locked.length) throw notFound('Screen');
    const movie = await tx.movie.findUnique({ where: { id: data.movieId } });
    if (!movie) throw notFound('Movie');
    const endTime = new Date(data.startTime.getTime() + movie.durationMins * 60_000);
    const clash = await tx.show.findFirst({
      where: {
        screenId: data.screenId,
        ...(id && { id: { not: id } }),
        startTime: { lt: endTime },
        endTime: { gt: data.startTime },
      },
    });
    if (clash) throw new AppError(409, `Overlaps show #${clash.id} on this screen`, 'SHOW_OVERLAP');
    const row = { ...data, endTime };
    return id
      ? tx.show.update({ where: { id }, data: row, include: showInclude })
      : tx.show.create({ data: row, include: showInclude });
  });
}

export const create = (data: z.infer<typeof showSchema>) => save(data);

export async function update(id: number, patch: Partial<z.infer<typeof showSchema>>) {
  const cur = await prisma.show.findUniqueOrThrow({
    where: { id },
    include: { _count: { select: { bookings: true } } },
  });
  if (patch.screenId && patch.screenId !== cur.screenId && cur._count.bookings)
    throw new AppError(409, 'Cannot move a show with bookings to another screen', 'HAS_BOOKINGS');
  return save(
    {
      movieId: cur.movieId,
      screenId: cur.screenId,
      startTime: cur.startTime,
      basePrice: Number(cur.basePrice),
      ...patch,
    },
    id,
  );
}

export const remove = (id: number) => prisma.show.delete({ where: { id } });
