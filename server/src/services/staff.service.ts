import { prisma } from '../lib/prisma';
import { dayRange, notFound, todayStr } from '../lib/http';
import { showInclude } from './show.service';
import { bookingInclude } from './booking.service';

export const todaysShows = () =>
  prisma.show.findMany({
    where: { startTime: dayRange(todayStr()) },
    include: { ...showInclude, _count: { select: { bookingSeats: true } } },
    orderBy: { startTime: 'asc' },
  });

/** Accepts a booking id or the raw QR payload (which is the booking id). */
export async function verify(bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId.trim() },
    include: bookingInclude,
  });
  if (!booking) throw notFound('Ticket');
  const reason =
    booking.status !== 'CONFIRMED'
      ? `Booking is ${booking.status.toLowerCase()}`
      : booking.show.endTime <= new Date()
        ? 'Show has already ended'
        : null;
  return { valid: !reason, reason, booking };
}
