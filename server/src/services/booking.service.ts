import { z } from 'zod';
import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { AppError, notFound, pageArgs, paged, Page } from '../lib/http';
import { seatPrice } from '../lib/seats';
import { charge, PAYMENT_METHODS } from './payment.service';

export const seatIdsSchema = z.object({
  seatIds: z
    .array(z.number().int().positive())
    .min(1)
    .max(10)
    .refine((a) => new Set(a).size === a.length, 'Duplicate seats'),
});
export const checkoutSchema = seatIdsSchema.extend({
  showId: z.number().int().positive(),
  method: z.enum(PAYMENT_METHODS),
});

const isUniqueViolation = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && (e.code === 'P2002' || e.code === 'P2034');

export async function seatMap(showId: number, userId: number) {
  const show = await prisma.show.findUnique({
    where: { id: showId },
    include: {
      movie: true,
      screen: { include: { theatre: true, seats: { orderBy: [{ row: 'asc' }, { number: 'asc' }] } } },
    },
  });
  if (!show) throw notFound('Show');
  const [booked, locks] = await Promise.all([
    prisma.bookingSeat.findMany({ where: { showId }, select: { seatId: true } }),
    prisma.seatLock.findMany({ where: { showId, expiresAt: { gt: new Date() } } }),
  ]);
  const bookedIds = new Set(booked.map((b) => b.seatId));
  const lockBy = new Map(locks.map((l) => [l.seatId, l.userId]));
  const { seats, ...screen } = show.screen;
  return {
    show: { ...show, screen },
    seats: seats.map((s) => ({
      ...s,
      price: seatPrice(show.basePrice, s.type),
      status: bookedIds.has(s.id)
        ? 'BOOKED'
        : lockBy.get(s.id) === userId
          ? 'MINE'
          : lockBy.has(s.id)
            ? 'LOCKED'
            : 'AVAILABLE',
    })),
    lockExpiresAt: locks.find((l) => l.userId === userId)?.expiresAt ?? null,
  };
}

/**
 * Replaces the user's hold on this show with `seatIds`.
 * The SeatLock primary key (showId, seatId) makes concurrent holds on one seat impossible.
 */
export async function lockSeats(showId: number, userId: number, seatIds: number[]) {
  const show = await prisma.show.findUnique({
    where: { id: showId },
    select: { screenId: true, startTime: true },
  });
  if (!show) throw notFound('Show');
  if (show.startTime <= new Date()) throw new AppError(400, 'Show has already started', 'SHOW_STARTED');
  const valid = await prisma.seat.count({ where: { id: { in: seatIds }, screenId: show.screenId } });
  if (valid !== seatIds.length) throw new AppError(400, 'Seats do not belong to this show', 'INVALID_SEATS');

  try {
    return await prisma.$transaction(async (tx) => {
      const now = new Date();
      // keep the original deadline so re-selecting can't extend a hold forever
      const prev = await tx.seatLock.findFirst({ where: { showId, userId, expiresAt: { gt: now } } });
      const expiresAt = prev?.expiresAt ?? new Date(now.getTime() + config.lockMs);
      await tx.seatLock.deleteMany({
        where: { showId, OR: [{ userId }, { seatId: { in: seatIds }, expiresAt: { lte: now } }] },
      });
      if (await tx.bookingSeat.count({ where: { showId, seatId: { in: seatIds } } }))
        throw new AppError(409, 'Some seats are already booked', 'SEAT_TAKEN');
      await tx.seatLock.createMany({
        data: seatIds.map((seatId) => ({ showId, seatId, userId, expiresAt })),
      });
      return { expiresAt };
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError(409, 'Some seats were just taken by someone else', 'SEAT_TAKEN');
    throw e;
  }
}

export const releaseLocks = (showId: number, userId: number) =>
  prisma.seatLock.deleteMany({ where: { showId, userId } });

export const bookingInclude = {
  show: { include: { movie: true, screen: { select: { name: true, theatre: true } } } },
  seats: { include: { seat: true }, orderBy: { seatId: 'asc' } },
  payment: true,
  user: { select: { id: true, name: true, email: true } },
} satisfies Prisma.BookingInclude;

/** Frees the seats of a booking and marks it cancelled; returns false if it was already cancelled. */
async function release(tx: Prisma.TransactionClient, id: string) {
  const r = await tx.booking.updateMany({
    where: { id, status: { not: 'CANCELLED' } },
    data: { status: 'CANCELLED' },
  });
  if (!r.count) return false;
  // showId = NULL drops the rows out of UNIQUE(showId, seatId), freeing the seats; history keeps seatId
  await tx.bookingSeat.updateMany({ where: { bookingId: id }, data: { showId: null } });
  return true;
}

/**
 * Checkout: turns the user's live locks into a PENDING booking (the BookingSeat unique index is the
 * final guard against double booking), charges the mock gateway, then confirms.
 */
export async function checkout(userId: number, { showId, seatIds, method }: z.infer<typeof checkoutSchema>) {
  let booking;
  try {
    booking = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const show = await tx.show.findUnique({ where: { id: showId } });
      if (!show) throw notFound('Show');
      if (show.startTime <= now) throw new AppError(400, 'Show has already started', 'SHOW_STARTED');
      const locks = await tx.seatLock.findMany({
        where: { showId, userId, seatId: { in: seatIds }, expiresAt: { gt: now } },
        include: { seat: true },
      });
      if (locks.length !== seatIds.length)
        throw new AppError(
          409,
          'Your seat hold is missing or expired. Please select seats again.',
          'LOCK_EXPIRED',
        );
      const items = locks.map((l) => ({
        showId,
        seatId: l.seatId,
        price: seatPrice(show.basePrice, l.seat.type),
      }));
      const totalAmount = items.reduce((sum, i) => sum.add(i.price), new Prisma.Decimal(0));
      const b = await tx.booking.create({ data: { userId, showId, totalAmount, seats: { create: items } } });
      await tx.seatLock.deleteMany({ where: { showId, userId } });
      return b;
    });
  } catch (e) {
    if (isUniqueViolation(e))
      throw new AppError(409, 'Some seats were just booked by someone else', 'SEAT_TAKEN');
    throw e;
  }

  const result = await charge(booking.totalAmount, method);
  if (!result.ok) {
    await prisma.$transaction(async (tx) => {
      await release(tx, booking.id);
      await tx.payment.create({
        data: {
          bookingId: booking.id,
          amount: booking.totalAmount,
          method,
          status: 'FAILED',
          transactionRef: result.ref,
        },
      });
    });
    throw new AppError(402, 'Payment was declined', 'PAYMENT_FAILED');
  }
  return prisma.booking.update({
    where: { id: booking.id },
    data: {
      status: 'CONFIRMED',
      payment: {
        create: { amount: booking.totalAmount, method, status: 'SUCCESS', transactionRef: result.ref },
      },
    },
    include: bookingInclude,
  });
}

export async function myBookings(userId: number, page: Page) {
  const where = { userId };
  const [data, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: { createdAt: 'desc' },
      ...pageArgs(page),
    }),
    prisma.booking.count({ where }),
  ]);
  return paged(data, total, page);
}

export async function getBooking(id: string, user: { id: number; role: Role }) {
  const b = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  // 404 rather than 403 so booking ids can't be probed
  if (!b || (b.userId !== user.id && user.role === 'CUSTOMER')) throw notFound('Booking');
  return b;
}

export async function cancel(id: string, user: { id: number; role: Role }) {
  const b = await prisma.booking.findUnique({ where: { id }, include: { show: true } });
  if (!b || (b.userId !== user.id && user.role !== 'ADMIN')) throw notFound('Booking');
  if (b.show.startTime <= new Date())
    throw new AppError(400, 'Cannot cancel after the show has started', 'SHOW_STARTED');
  await prisma.$transaction(async (tx) => {
    if (!(await release(tx, id)))
      throw new AppError(400, 'Booking is already cancelled', 'ALREADY_CANCELLED');
    // shortcut: mock refund is just a status flip; call the gateway's refund API here with a real provider
    await tx.payment.updateMany({
      where: { bookingId: id, status: 'SUCCESS' },
      data: { status: 'REFUNDED' },
    });
  });
  return getBooking(id, user);
}

/** Deletes expired holds and cancels bookings stuck in PENDING (e.g. the process died mid-payment). */
export async function expireStale() {
  await prisma.seatLock.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  const stale = await prisma.booking.findMany({
    where: { status: 'PENDING', createdAt: { lt: new Date(Date.now() - config.pendingBookingMs) } },
    select: { id: true },
  });
  for (const { id } of stale) await prisma.$transaction((tx) => release(tx, id));
}
