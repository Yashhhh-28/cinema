import { http, prisma, resetDb, showFixture, userWithToken } from './helpers';
import * as payment from '../src/services/payment.service';

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

const lock = (auth: string, showId: number, seatIds: number[]) =>
  http().post(`/api/v1/shows/${showId}/locks`).set('Authorization', auth).send({ seatIds });
const book = (auth: string, showId: number, seatIds: number[]) =>
  http().post('/api/v1/bookings').set('Authorization', auth).send({ showId, seatIds, method: 'UPI' });

describe('booking flow', () => {
  it('locks, books with seat-type pricing, shows the e-ticket, and cancels to free the seat', async () => {
    const { show, seats } = await showFixture(100);
    const u = await userWithToken();
    const premium = seats.find((s) => s.type === 'PREMIUM')!;
    const regular = seats.find((s) => s.type === 'REGULAR')!;

    expect((await lock(u.auth, show.id, [regular.id, premium.id])).status).toBe(200);
    const res = await book(u.auth, show.id, [regular.id, premium.id]);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'CONFIRMED',
      totalAmount: '250',
      payment: { status: 'SUCCESS' },
    });
    expect(await prisma.seatLock.count()).toBe(0);

    const map = await http().get(`/api/v1/shows/${show.id}/seats`).set('Authorization', u.auth);
    expect(map.body.data.seats.find((s: { id: number }) => s.id === premium.id).status).toBe('BOOKED');

    const other = await userWithToken();
    expect(
      (await http().get(`/api/v1/bookings/${res.body.data.id}`).set('Authorization', other.auth)).status,
    ).toBe(404);

    const cancel = await http()
      .post(`/api/v1/bookings/${res.body.data.id}/cancel`)
      .set('Authorization', u.auth);
    expect(cancel.body.data).toMatchObject({ status: 'CANCELLED', payment: { status: 'REFUNDED' } });
    expect(cancel.body.data.seats).toHaveLength(2); // history keeps the seats
    // seat is free again for someone else
    expect((await lock(other.auth, show.id, [premium.id])).status).toBe(200);
    expect((await book(other.auth, show.id, [premium.id])).status).toBe(201);
  });

  it('refuses checkout without a live lock', async () => {
    const { show, seats } = await showFixture();
    const u = await userWithToken();
    expect((await book(u.auth, show.id, [seats[0].id])).body.error.code).toBe('LOCK_EXPIRED');
    await lock(u.auth, show.id, [seats[0].id]);
    await prisma.seatLock.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await book(u.auth, show.id, [seats[0].id])).status).toBe(409);
    // an expired lock can be taken over by another user
    const v = await userWithToken();
    expect((await lock(v.auth, show.id, [seats[0].id])).status).toBe(200);
  });

  it('race: many users grabbing the same seat at once produce exactly one booking', async () => {
    const { show, seats } = await showFixture();
    const seatId = seats[0].id;
    const users = await Promise.all(Array.from({ length: 8 }, () => userWithToken()));

    const locks = await Promise.all(users.map((u) => lock(u.auth, show.id, [seatId])));
    expect(locks.filter((r) => r.status === 200)).toHaveLength(1);
    expect(locks.filter((r) => r.status === 409)).toHaveLength(users.length - 1);

    const results = await Promise.all(users.map((u) => book(u.auth, show.id, [seatId])));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.every((r) => r.status === 201 || r.status === 409)).toBe(true);
    expect(await prisma.bookingSeat.count({ where: { showId: show.id, seatId } })).toBe(1);
    expect(await prisma.booking.count({ where: { status: 'CONFIRMED' } })).toBe(1);
  });

  it('race: the unique index blocks a double booking even if two checkouts get past the lock check', async () => {
    const { show, seats } = await showFixture();
    const [a, b] = await Promise.all([userWithToken(), userWithToken()]);
    const data = (userId: number) => ({
      userId,
      showId: show.id,
      totalAmount: 100,
      seats: { create: [{ showId: show.id, seatId: seats[0].id, price: 100 }] },
    });
    const outcomes = await Promise.allSettled([
      prisma.booking.create({ data: data(a.user.id) }),
      prisma.booking.create({ data: data(b.user.id) }),
    ]);
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    const rejected = outcomes.find((o) => o.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason.code).toBe('P2002');
  });

  it('releases the seats when the payment is declined', async () => {
    const { show, seats } = await showFixture();
    const u = await userWithToken();
    const spy = jest.spyOn(payment, 'charge').mockResolvedValueOnce({ ok: false, ref: 'MOCK-DECLINED' });
    await lock(u.auth, show.id, [seats[0].id]);
    const res = await book(u.auth, show.id, [seats[0].id]);
    spy.mockRestore();
    expect(res.status).toBe(402);
    expect(await prisma.booking.findFirst()).toMatchObject({ status: 'CANCELLED' });
    expect(await prisma.bookingSeat.count({ where: { showId: show.id } })).toBe(0);
  });

  it('staff verifies a ticket; cancelled tickets are rejected', async () => {
    const { show, seats } = await showFixture();
    const u = await userWithToken();
    const staff = await userWithToken('STAFF');
    await lock(u.auth, show.id, [seats[0].id]);
    const { body } = await book(u.auth, show.id, [seats[0].id]);
    const ok = await http()
      .post('/api/v1/staff/verify')
      .set('Authorization', staff.auth)
      .send({ bookingId: body.data.id });
    expect(ok.body.data.valid).toBe(true);
    await http().post(`/api/v1/bookings/${body.data.id}/cancel`).set('Authorization', u.auth);
    const no = await http()
      .post('/api/v1/staff/verify')
      .set('Authorization', staff.auth)
      .send({ bookingId: body.data.id });
    expect(no.body.data).toMatchObject({ valid: false, reason: 'Booking is cancelled' });
    expect(
      (await http().post('/api/v1/staff/verify').set('Authorization', u.auth).send({ bookingId: 'x' }))
        .status,
    ).toBe(403);
  });
});
