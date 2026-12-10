import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { dayRange, optionalDate, todayStr } from '../lib/http';
import { showInclude } from './show.service';

export const dashboardQuery = z.object({ from: optionalDate, to: optionalDate });

const occupancyOf = (s: { _count: { bookingSeats: number }; screen: { totalSeats: number } }) =>
  s.screen.totalSeats ? Math.round((s._count.bookingSeats / s.screen.totalSeats) * 1000) / 10 : 0;

export async function dashboard(q: z.infer<typeof dashboardQuery>) {
  const to = dayRange(q.to ?? todayStr()).lt; // inclusive end day
  const from = q.from ? dayRange(q.from).gte : new Date(to.getTime() - 30 * 864e5);
  const withCount = { ...showInclude, _count: { select: { bookingSeats: true } } };

  const [bookings, shows, upcoming] = await Promise.all([
    prisma.booking.findMany({
      where: { status: 'CONFIRMED', createdAt: { gte: from, lt: to } },
      select: {
        createdAt: true,
        totalAmount: true,
        show: { select: { movie: { select: { id: true, title: true } } } },
      },
    }),
    prisma.show.findMany({
      where: { startTime: { gte: from, lt: to } },
      include: withCount,
      orderBy: { startTime: 'desc' },
      take: 100,
    }),
    prisma.show.findMany({
      where: { startTime: { gt: new Date() } },
      include: withCount,
      orderBy: { startTime: 'asc' },
      take: 10,
    }),
  ]);

  // shortcut: aggregated in JS so day buckets follow the cinema TZ; move to SQL GROUP BY past ~100k bookings/range
  const byDay = new Map<string, { revenue: number; bookings: number }>();
  const byMovie = new Map<number, { movieId: number; title: string; revenue: number; bookings: number }>();
  for (const b of bookings) {
    const amount = Number(b.totalAmount);
    const day = b.createdAt.toLocaleDateString('en-CA');
    const d = byDay.get(day) ?? { revenue: 0, bookings: 0 };
    byDay.set(day, { revenue: d.revenue + amount, bookings: d.bookings + 1 });
    const { id, title } = b.show.movie;
    const m = byMovie.get(id) ?? { movieId: id, title, revenue: 0, bookings: 0 };
    byMovie.set(id, { ...m, revenue: m.revenue + amount, bookings: m.bookings + 1 });
  }
  const round = (n: number) => Math.round(n * 100) / 100;

  return {
    range: { from, to },
    totals: {
      revenue: round(bookings.reduce((s, b) => s + Number(b.totalAmount), 0)),
      bookings: bookings.length,
    },
    revenueByDay: [...byDay]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, ...v, revenue: round(v.revenue) })),
    revenueByMovie: [...byMovie.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .map((m) => ({ ...m, revenue: round(m.revenue) })),
    occupancy: shows.map((s) => ({ ...s, bookedSeats: s._count.bookingSeats, occupancy: occupancyOf(s) })),
    upcoming: upcoming.map((s) => ({ ...s, bookedSeats: s._count.bookingSeats, occupancy: occupancyOf(s) })),
  };
}
