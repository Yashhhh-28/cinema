import { http, prisma, resetDb, showFixture, userWithToken } from './helpers';
import { seatLayout } from '../src/lib/seats';

let admin: string;
beforeAll(async () => {
  await resetDb();
  admin = (await userWithToken('ADMIN')).auth;
});
afterAll(() => prisma.$disconnect());

describe('admin catalog', () => {
  it('creates a screen with an auto-generated seat layout', async () => {
    const t = await http()
      .post('/api/v1/theatres')
      .set('Authorization', admin)
      .send({ name: 'X', city: 'Y', address: 'Z' });
    const s = await http()
      .post(`/api/v1/theatres/${t.body.data.id}/screens`)
      .set('Authorization', admin)
      .send({ name: 'S1', rows: 4, cols: 5, premiumRows: 1, reclinerRows: 1 });
    expect(s.status).toBe(201);
    expect(s.body.data.totalSeats).toBe(24); // 2 regular x5, 1 front gold x5, back premium row 5+4
    const seats = await prisma.seat.findMany({ where: { screenId: s.body.data.id } });
    expect(seats.filter((x) => x.type === 'RECLINER').map((x) => x.row)).toEqual(Array(9).fill('A'));
    expect(seats.filter((x) => x.type === 'PREMIUM').map((x) => x.row)).toEqual(Array(5).fill('B'));
  });

  it('builds the tiered layout: regular front rows, gold rows with side blocks, wide premium back row', () => {
    const seats = seatLayout(7, 16, 4, 1);
    const row = (r: string) => seats.filter((s) => s.row === r);
    expect(['G', 'F'].map((r) => row(r).length)).toEqual([16, 16]);
    expect(row('G').every((s) => s.type === 'REGULAR')).toBe(true);
    expect(row('E')).toHaveLength(16); // front gold row: centre block only
    for (const r of ['D', 'C', 'B']) {
      expect(row(r).every((s) => s.type === 'PREMIUM')).toBe(true);
      expect(row(r).map((s) => s.col)).toEqual([
        1,
        2,
        3,
        ...Array.from({ length: 16 }, (_, i) => 5 + i),
        22,
        23,
        24,
      ]);
      expect(row(r).map((s) => s.number)).toEqual(Array.from({ length: 22 }, (_, i) => i + 1));
    }
    expect(row('A')).toHaveLength(20);
    expect(row('A').every((s) => s.type === 'RECLINER')).toBe(true);
    expect(row('A')[0].col).toBe(3);
  });

  it('rejects overlapping shows on the same screen', async () => {
    const { movie, screen, show } = await showFixture();
    const overlap = new Date(show.startTime.getTime() + 60 * 60_000).toISOString();
    const res = await http()
      .post('/api/v1/shows')
      .set('Authorization', admin)
      .send({ movieId: movie.id, screenId: screen.id, startTime: overlap, basePrice: 100 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SHOW_OVERLAP');
    const after = new Date(show.endTime.getTime()).toISOString();
    const ok = await http()
      .post('/api/v1/shows')
      .set('Authorization', admin)
      .send({ movieId: movie.id, screenId: screen.id, startTime: after, basePrice: 100 });
    expect(ok.status).toBe(201);
  });

  it('accepts bundled poster paths and full URLs, rejects other poster values', async () => {
    const movie = {
      title: 'P',
      genre: 'Drama',
      language: 'English',
      durationMins: 90,
      rating: 7,
      releaseDate: '2026-01-01',
    };
    const post = (posterUrl: string) =>
      http()
        .post('/api/v1/movies')
        .set('Authorization', admin)
        .send({ ...movie, posterUrl });
    expect((await post('/posters/m1.jpg')).status).toBe(201);
    expect((await post('https://example.com/p.jpg')).status).toBe(201);
    expect((await post('not a poster')).status).toBe(400);
  });

  it('paginates and filters movies', async () => {
    const res = await http().get('/api/v1/movies?genre=Drama&limit=1&page=1');
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 1 });
    expect(res.body.data.every((m: { genre: string }) => m.genre === 'Drama')).toBe(true);
  });
});
