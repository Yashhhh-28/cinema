import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { seatLayout } from '../src/lib/seats';

const prisma = new PrismaClient();

const movies = [
  [
    'The Last Lighthouse',
    'A keeper on a remote island uncovers a signal from the deep.',
    'Thriller',
    'English',
    128,
    8.1,
  ],
  ['Monsoon Letters', 'Two strangers fall in love through misdelivered mail.', 'Romance', 'Hindi', 142, 7.6],
  [
    'Circuit Breakers',
    'A ragtag team of engineers races to stop a rogue grid AI.',
    'Sci-Fi',
    'English',
    117,
    7.9,
  ],
  ['Kaadu', 'A forest ranger confronts poachers in the Western Ghats.', 'Action', 'Tamil', 151, 8.4],
  [
    'Paper Kites',
    'A grandfather and granddaughter build kites for a city festival.',
    'Drama',
    'Hindi',
    109,
    7.2,
  ],
  ['Laugh Track', 'A failing sitcom writer accidentally becomes a viral star.', 'Comedy', 'English', 98, 6.9],
] as const;

async function main() {
  // wipe in FK order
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

  const hash = (p: string) => bcrypt.hash(p, 10);
  await prisma.user.createMany({
    data: [
      { name: 'Admin', email: 'admin@cinema.local', passwordHash: await hash('Admin@123'), role: 'ADMIN' },
      { name: 'Staff', email: 'staff@cinema.local', passwordHash: await hash('Staff@123'), role: 'STAFF' },
      { name: 'Casey Customer', email: 'customer@cinema.local', passwordHash: await hash('Customer@123') },
    ],
  });

  const createdMovies = await Promise.all(
    movies.map(([title, description, genre, language, durationMins, rating], i) =>
      prisma.movie.create({
        data: {
          title,
          description,
          genre,
          language,
          durationMins,
          rating,
          posterUrl: `https://picsum.photos/seed/movie${i + 1}/400/600`,
          releaseDate: new Date(Date.now() - i * 7 * 864e5),
        },
      }),
    ),
  );

  const theatres = [
    { name: 'Starlight Multiplex', city: 'Mumbai', address: '12 Marine Drive' },
    { name: 'Orbit Cinemas', city: 'Bengaluru', address: '88 MG Road' },
  ];
  const screens = [];
  for (const t of theatres) {
    const theatre = await prisma.theatre.create({ data: t });
    for (const [name, rows, cols, prem, rec] of [
      ['Screen 1', 7, 16, 4, 1],
      ['Screen 2', 6, 12, 3, 1],
    ] as const) {
      const seats = seatLayout(rows, cols, prem, rec);
      screens.push(
        await prisma.screen.create({
          data: {
            theatreId: theatre.id,
            name,
            totalSeats: seats.length,
            seats: { createMany: { data: seats } },
          },
        }),
      );
    }
  }

  // 3 days x 4 slots per screen; slots are spaced wider than the longest movie
  const slots = [10, 14, 18.5, 22];
  let m = 0;
  for (let day = 0; day < 3; day++) {
    for (const screen of screens) {
      for (const hour of slots) {
        const movie = createdMovies[m++ % createdMovies.length];
        const start = new Date();
        start.setDate(start.getDate() + day);
        start.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0);
        if (start <= new Date()) continue;
        await prisma.show.create({
          data: {
            movieId: movie.id,
            screenId: screen.id,
            startTime: start,
            endTime: new Date(start.getTime() + movie.durationMins * 60_000),
            basePrice: 200 + (hour >= 18 ? 100 : 0),
          },
        });
      }
    }
  }
  // a few paid bookings so the dashboard has data
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: 'customer@cinema.local' } });
  const firstShows = await prisma.show.findMany({
    orderBy: { startTime: 'asc' },
    take: 4,
    include: { screen: { include: { seats: { take: 3 } } } },
  });
  for (const [i, show] of firstShows.entries()) {
    const seats = show.screen.seats.slice(0, i + 1);
    const total = show.basePrice.mul(seats.length);
    await prisma.booking.create({
      data: {
        userId: customer.id,
        showId: show.id,
        status: 'CONFIRMED',
        totalAmount: total,
        seats: { create: seats.map((s) => ({ showId: show.id, seatId: s.id, price: show.basePrice })) },
        payment: {
          create: { amount: total, method: 'CARD', status: 'SUCCESS', transactionRef: `SEED-${show.id}` },
        },
      },
    });
  }

  console.log(
    'Seeded: admin@cinema.local / Admin@123, staff@cinema.local / Staff@123, customer@cinema.local / Customer@123',
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
