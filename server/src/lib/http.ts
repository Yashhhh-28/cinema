import { z } from 'zod';
import { Request } from 'express';

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = 'ERROR',
  ) {
    super(message);
  }
}

export const notFound = (what = 'Resource') => new AppError(404, `${what} not found`, 'NOT_FOUND');

export const idParam = (req: Request, name = 'id') =>
  z.coerce.number().int().positive().parse(req.params[name]);

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type Page = z.infer<typeof pageSchema>;

export const pageArgs = ({ page, limit }: Page) => ({ skip: (page - 1) * limit, take: limit });

export const paged = <T>(data: T[], total: number, { page, limit }: Page) => ({
  data,
  meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
});

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
export const optionalDate = dateStr.optional();

/** Local-day [start, end) for a YYYY-MM-DD string, in the server's TZ (the cinema's timezone). */
export const dayRange = (date: string) => {
  const gte = new Date(`${date}T00:00:00`);
  const lt = new Date(gte);
  lt.setDate(lt.getDate() + 1);
  return { gte, lt };
};

export const todayStr = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local
