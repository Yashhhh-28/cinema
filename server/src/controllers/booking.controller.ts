import { Request, Response } from 'express';
import { z } from 'zod';
import { idParam, pageSchema } from '../lib/http';
import * as bookings from '../services/booking.service';

const bookingId = (req: Request) => z.string().min(1).max(30).parse(req.params.id);

export const seatMap = async (req: Request, res: Response) => {
  res.json({ data: await bookings.seatMap(idParam(req), req.user!.id) });
};
export const lockSeats = async (req: Request, res: Response) => {
  const { seatIds } = bookings.seatIdsSchema.parse(req.body);
  res.json({ data: await bookings.lockSeats(idParam(req), req.user!.id, seatIds) });
};
export const releaseLocks = async (req: Request, res: Response) => {
  await bookings.releaseLocks(idParam(req), req.user!.id);
  res.status(204).end();
};
export const checkout = async (req: Request, res: Response) => {
  res
    .status(201)
    .json({ data: await bookings.checkout(req.user!.id, bookings.checkoutSchema.parse(req.body)) });
};
export const mine = async (req: Request, res: Response) => {
  res.json(await bookings.myBookings(req.user!.id, pageSchema.parse(req.query)));
};
export const get = async (req: Request, res: Response) => {
  res.json({ data: await bookings.getBooking(bookingId(req), req.user!) });
};
export const cancel = async (req: Request, res: Response) => {
  res.json({ data: await bookings.cancel(bookingId(req), req.user!) });
};
