import { http, prisma, resetDb, showFixture, userWithToken } from './helpers';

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
    expect(s.body.data.totalSeats).toBe(20);
    const seats = await prisma.seat.findMany({ where: { screenId: s.body.data.id } });
    expect(seats.filter((x) => x.type === 'RECLINER').map((x) => x.row)).toEqual(Array(5).fill('D'));
    expect(seats.filter((x) => x.type === 'PREMIUM').map((x) => x.row)).toEqual(Array(5).fill('C'));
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

  it('paginates and filters movies', async () => {
    const res = await http().get('/api/v1/movies?genre=Drama&limit=1&page=1');
    expect(res.status).toBe(200);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 1 });
    expect(res.body.data.every((m: { genre: string }) => m.genre === 'Drama')).toBe(true);
  });
});
