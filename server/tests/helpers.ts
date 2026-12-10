import request from 'supertest';
import bcrypt from 'bcrypt';
import { Role } from '@prisma/client';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { seatLayout } from '../src/lib/seats';

export const http = () => request(app);
export { prisma };

export async function resetDb() {
  await prisma.payment.deleteMany();
  await prisma.bookingSeat.deleteMany();
  await prisma.seatLock.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.show.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.screen.deleteMany();
  await prisma.theatre.deleteMany();
  await prisma.movie.deleteMany();
  await prisma.user.deleteMany();
}

let n = 0;
/** Creates a user directly and returns a valid access token for it. */
export async function userWithToken(role: Role = 'CUSTOMER') {
  const email = `u${++n}-${Date.now()}@test.io`;
  const user = await prisma.user.create({
    data: { name: `User ${n}`, email, role, passwordHash: await bcrypt.hash('password1', 4) },
  });
  const res = await http().post('/api/v1/auth/login').send({ email, password: 'password1' });
  return { user, token: res.body.data.accessToken as string, auth: `Bearer ${res.body.data.accessToken}` };
}

/** A movie + theatre + 2x3 screen + one show starting in 1 day. */
export async function showFixture(basePrice = 100) {
  const movie = await prisma.movie.create({
    data: {
      title: 'Test Movie',
      description: '',
      genre: 'Drama',
      language: 'English',
      durationMins: 120,
      rating: 7,
      releaseDate: new Date(),
    },
  });
  const theatre = await prisma.theatre.create({ data: { name: 'T', city: 'Testville', address: '1 Road' } });
  const seats = seatLayout(2, 3, 1, 0);
  const screen = await prisma.screen.create({
    data: {
      theatreId: theatre.id,
      name: 'S',
      totalSeats: seats.length,
      seats: { createMany: { data: seats } },
    },
    include: { seats: { orderBy: [{ row: 'asc' }, { number: 'asc' }] } },
  });
  const startTime = new Date(Date.now() + 864e5);
  const show = await prisma.show.create({
    data: {
      movieId: movie.id,
      screenId: screen.id,
      startTime,
      endTime: new Date(startTime.getTime() + 120 * 60_000),
      basePrice,
    },
  });
  return { movie, theatre, screen, seats: screen.seats, show };
}
