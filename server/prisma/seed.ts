import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { seatLayout } from '../src/lib/seats';

const prisma = new PrismaClient();

// Real films; posters live in client/public/posters (served by the web app). Ratings are IMDb user scores
// as reported in late 2026, runtimes the theatrical length, both rounded where sources disagree.
const movies = [
  {
    title: 'Coyote vs. Acme',
    description:
      "Wile E. Coyote hires a down-on-his-luck lawyer to sue the Acme Corporation over the faulty products that keep failing him in his hunt for the Road Runner, setting up a courtroom showdown with Acme's ruthless boss.",
    genre: 'Comedy',
    language: 'English',
    durationMins: 103,
    rating: 7.7,
    releaseDate: '2026-08-28',
  },
  {
    title: 'War',
    description:
      'An Indian intelligence agent is assigned to hunt down his former mentor, a decorated soldier who appears to have gone rogue, leading to a globe-spanning chase.',
    genre: 'Action',
    language: 'Hindi',
    durationMins: 156,
    rating: 6.6,
    releaseDate: '2019-10-02',
  },
  {
    title: 'Hanuman Ansh',
    description:
      'A biographical drama about the life of the saint Neem Karoli Baba, revered by his devotees as an incarnation of Lord Hanuman, and the faith he inspired.',
    genre: 'Drama',
    language: 'Hindi',
    durationMins: 150,
    rating: 8.7,
    releaseDate: '2026-08-07',
  },
  {
    title: 'Avatar: Fire and Ash',
    description:
      "Jake Sully and Neytiri's family face a new threat on Pandora: the Ash People, an aggressive Na'vi clan led by the fierce Varang, as the conflict with humans escalates.",
    genre: 'Sci-Fi',
    language: 'English',
    durationMins: 195,
    rating: 7.5,
    releaseDate: '2025-12-19',
  },
  {
    title: 'Joker',
    description:
      'In Gotham City, failed comedian Arthur Fleck is ignored and mistreated by society, and his slide into madness transforms him into the criminal known as the Joker.',
    genre: 'Thriller',
    language: 'English',
    durationMins: 122,
    rating: 8.4,
    releaseDate: '2019-10-04',
  },
  {
    title: 'The Odyssey',
    description:
      "Christopher Nolan's epic of Homer's poem: after the Trojan War, the Greek king Odysseus fights monsters, gods and the sea on his long voyage home to Ithaca.",
    genre: 'Adventure',
    language: 'English',
    durationMins: 173,
    rating: 8.5,
    releaseDate: '2026-07-17',
  },
  {
    title: 'The Lord of the Rings: The Fellowship of the Ring',
    description:
      'A meek hobbit, Frodo Baggins, and eight companions set out on a journey to destroy the One Ring before the Dark Lord Sauron can reclaim it.',
    genre: 'Fantasy',
    language: 'English',
    durationMins: 178,
    rating: 8.9,
    releaseDate: '2001-12-19',
  },
  {
    title: 'Doctor Strange in the Multiverse of Madness',
    description:
      'Doctor Strange teams up with a mysterious teenager who can travel between universes and faces a powerful new threat as the multiverse breaks open.',
    genre: 'Sci-Fi',
    language: 'English',
    durationMins: 126,
    rating: 6.9,
    releaseDate: '2022-05-06',
  },
];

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
    movies.map((m, i) =>
      prisma.movie.create({
        data: { ...m, releaseDate: new Date(m.releaseDate), posterUrl: `/posters/m${i + 1}.jpg` },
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
