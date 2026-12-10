import { Request, Response } from 'express';
import { z } from 'zod';
import * as staff from '../services/staff.service';

export const todaysShows = async (_req: Request, res: Response) => {
  res.json({ data: await staff.todaysShows() });
};
export const verify = async (req: Request, res: Response) => {
  const { bookingId } = z.object({ bookingId: z.string().trim().min(1).max(60) }).parse(req.body);
  res.json({ data: await staff.verify(bookingId) });
};
