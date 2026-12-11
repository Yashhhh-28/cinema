import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { dayRange, optionalDate, pageArgs, paged, pageSchema } from '../lib/http';

export const movieSchema = z.object({
  title: z.string().trim().min(1).max(190),
  description: z.string().trim().max(5000).default(''),
  genre: z.string().trim().min(1).max(50),
  language: z.string().trim().min(1).max(50),
  durationMins: z.coerce.number().int().min(1).max(600),
  rating: z.coerce.number().min(0).max(10),
  posterUrl: z
    .union([
      z.string().trim().url(),
      z
        .string()
        .trim()
        .regex(/^\/[\w\-./]+$/, 'Must be a URL or /path'),
    ])
    .pipe(z.string().max(1000))
    .nullish(),
  releaseDate: z.coerce.date(),
});

export const movieQuery = pageSchema.extend({
  search: z.string().trim().max(100).optional(),
  genre: z.string().optional(),
  language: z.string().optional(),
  city: z.string().optional(),
  date: optionalDate,
});

export async function list(q: z.infer<typeof movieQuery>) {
  const where: Prisma.MovieWhereInput = {
    ...(q.search && { title: { contains: q.search } }), // MySQL default collation is case-insensitive
    ...(q.genre && { genre: q.genre }),
    ...(q.language && { language: q.language }),
    ...((q.city || q.date) && {
      shows: {
        some: {
          ...(q.date && { startTime: dayRange(q.date) }),
          ...(q.city && { screen: { theatre: { city: q.city } } }),
        },
      },
    }),
  };
  const [data, total] = await Promise.all([
    prisma.movie.findMany({ where, orderBy: { releaseDate: 'desc' }, ...pageArgs(q) }),
    prisma.movie.count({ where }),
  ]);
  return paged(data, total, q);
}

export async function filters() {
  const [genres, languages, cities] = await Promise.all([
    prisma.movie.findMany({ distinct: ['genre'], select: { genre: true }, orderBy: { genre: 'asc' } }),
    prisma.movie.findMany({
      distinct: ['language'],
      select: { language: true },
      orderBy: { language: 'asc' },
    }),
    prisma.theatre.findMany({ distinct: ['city'], select: { city: true }, orderBy: { city: 'asc' } }),
  ]);
  return {
    genres: genres.map((g) => g.genre),
    languages: languages.map((l) => l.language),
    cities: cities.map((c) => c.city),
  };
}

export const get = (id: number) => prisma.movie.findUniqueOrThrow({ where: { id } });
export const create = (data: z.infer<typeof movieSchema>) => prisma.movie.create({ data });
export const update = (id: number, data: Partial<z.infer<typeof movieSchema>>) =>
  prisma.movie.update({ where: { id }, data });
export const remove = (id: number) => prisma.movie.delete({ where: { id } });
