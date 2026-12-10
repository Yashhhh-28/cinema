import { http, prisma, resetDb, userWithToken } from './helpers';

beforeAll(resetDb);
afterAll(() => prisma.$disconnect());

const cookieOf = (res: { headers: Record<string, unknown> }) =>
  (res.headers['set-cookie'] as string[]).find((c) => c.startsWith('refreshToken='))!.split(';')[0];

describe('auth', () => {
  it('registers, reads profile, refreshes, and logout revokes the refresh token', async () => {
    const reg = await http()
      .post('/api/v1/auth/register')
      .send({ name: 'Ann', email: 'ANN@test.io', password: 'password1' });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user).toMatchObject({ email: 'ann@test.io', role: 'CUSTOMER' });
    expect(reg.body.data.user.passwordHash).toBeUndefined();
    expect(reg.body.data.refreshToken).toBeUndefined(); // cookie only

    const me = await http()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    expect(me.body.data.email).toBe('ann@test.io');

    const cookie = cookieOf(reg);
    const ref = await http().post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(ref.status).toBe(200);
    expect(ref.body.data.accessToken).toBeTruthy();

    expect((await http().post('/api/v1/auth/logout').set('Cookie', cookie)).status).toBe(204);
    expect((await http().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('rejects duplicate email, bad password and invalid input', async () => {
    const dup = await http()
      .post('/api/v1/auth/register')
      .send({ name: 'Ann', email: 'ann@test.io', password: 'password1' });
    expect(dup.status).toBe(409);
    const bad = await http()
      .post('/api/v1/auth/login')
      .send({ email: 'ann@test.io', password: 'wrong-pass' });
    expect(bad.status).toBe(401);
    const inv = await http().post('/api/v1/auth/register').send({ email: 'nope' });
    expect(inv.status).toBe(400);
    expect(inv.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces roles on admin routes', async () => {
    const { auth } = await userWithToken('CUSTOMER');
    expect((await http().post('/api/v1/movies').send({})).status).toBe(401);
    expect((await http().post('/api/v1/movies').set('Authorization', auth).send({})).status).toBe(403);
    expect((await http().get('/api/v1/admin/dashboard').set('Authorization', auth)).status).toBe(403);
  });
});
