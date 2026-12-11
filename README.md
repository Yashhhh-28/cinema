# Marquee: Cinema Management System

Full-stack cinema booking app with three roles:

- Customers browse movies, pick seats on a live seat map, pay with a mock gateway and get a QR e-ticket.
- Staff check tickets at the door.
- Admins manage the catalogue and watch revenue and occupancy.

| Layer    | Stack                                                                         |
| -------- | ----------------------------------------------------------------------------- |
| API      | Node 24, Express 5, TypeScript, Prisma 6, Zod, JWT, bcrypt, helmet, CORS      |
| Database | MySQL 8 (8.4 LTS image)                                                       |
| Web      | React 19, Vite, TypeScript, Tailwind CSS 4, React Router, TanStack Query, Zod |
| Tests    | Jest + Supertest against a real MySQL test database                           |

```
server/   src/{routes,controllers,services,middlewares,lib}, prisma/{schema.prisma,seed.ts,migrations}, tests/
client/   src/{pages,components,api,hooks,context}
docker-compose.yml
```

## Run everything with Docker

```bash
cp .env.example .env              # change the JWT secrets
docker compose up -d --build      # mysql + api (runs migrations on start) + web
docker compose exec api npm run seed
```

- Web: http://localhost:8080 (nginx serves the app and proxies `/api` to the API)
- API: http://localhost:4000/api/v1
- MySQL: `localhost:3307` (user `root`, password from `.env`)

Seeded accounts:

| Role     | Email                 | Password     |
| -------- | --------------------- | ------------ |
| Admin    | admin@cinema.local    | Admin@123    |
| Staff    | staff@cinema.local    | Staff@123    |
| Customer | customer@cinema.local | Customer@123 |

The seed **wipes all data** and creates 6 movies, 2 theatres with 2 screens each, 3 days of shows and a few paid bookings.

## Local development

You need Node 24 and Docker (for MySQL only).

```bash
docker compose up -d mysql

cd server
cp .env.example .env
npm install
npx prisma migrate dev            # applies migrations, generates the client
npm run seed
npm run dev                       # http://localhost:4000

cd ../client
npm install
npm run dev                       # http://localhost:5173 (proxies /api to :4000)
```

### Tests

```bash
cd server
npm test
```

Tests use `TEST_DATABASE_URL` (default `mysql://root:root@localhost:3307/cinema_test`). The setup refuses any URL whose database name doesn't contain `test`. It runs `prisma migrate deploy`, and each test file clears its own tables.

The suite covers auth (refresh rotation, logout revocation), role checks, seat-layout generation, show-overlap rejection, the full lock → pay → ticket → cancel flow, declined payments, staff verification, and two double-booking race tests:

1. Eight users lock and check out the same seat at once. Exactly one booking succeeds.
2. Two raw inserts bypass the lock check entirely. The `UNIQUE(showId, seatId)` index still lets only one through.

### Lint and format

```bash
cd server && npm run lint && npm run typecheck
cd client && npm run lint && npm run typecheck
npx prettier --check .            # from the repo root
```

## How booking concurrency works

1. **Seat hold.** `POST /shows/:id/locks` replaces the user's hold with the chosen seats, in a transaction. `SeatLock` has primary key `(showId, seatId)`, so the database lets only one user hold a seat. Expired holds are deleted first so they can be taken over. A hold lasts 10 minutes from the first seat picked, and changing the selection doesn't reset the timer.
2. **Checkout.** `POST /bookings` runs one transaction that checks the caller still holds live locks on every seat, then creates a `PENDING` booking with its `BookingSeat` rows and drops the locks. `BookingSeat` has `UNIQUE(showId, seatId)`, the final guard: even if two checkouts somehow get past the lock check, MySQL rejects the second insert and the API returns 409.
3. **Payment.** The mock gateway is called outside the transaction. On success the booking becomes `CONFIRMED` with a `Payment` row. On a decline the booking is cancelled and the seats are freed.
4. **Cancellation.** This is allowed until the show starts. The booking becomes `CANCELLED`, the payment `REFUNDED`, and each `BookingSeat.showId` is set to `NULL`. MySQL allows many NULLs in a unique index, so the seat is free again while the history keeps the seat numbers.
5. **Cleanup.** Every minute the API deletes expired locks and cancels bookings stuck in `PENDING` for more than 15 minutes.

Show scheduling locks the screen row (`SELECT … FOR UPDATE`) before checking for overlaps, so two admins can't create clashing shows at the same time.

## API

All routes are under `/api/v1`. Errors always look like `{ "error": { "code", "message", "details?" } }`. List endpoints return `{ data, meta: { page, limit, total, totalPages } }` and take `?page=&limit=`.

| Method & path                                                        | Who                          | Notes                                                             |
| -------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------- |
| `POST /auth/register`, `/auth/login`                                 | public                       | rate limited; returns access token, sets httpOnly refresh cookie  |
| `POST /auth/refresh`, `/auth/logout`                                 | cookie                       | refresh rotates the cookie; logout revokes all refresh tokens     |
| `GET /auth/me`                                                       | signed in                    |                                                                   |
| `GET /movies?search&genre&language&city&date`                        | public                       | `date` = `YYYY-MM-DD` with shows that day                         |
| `GET /movies/filters`, `GET /movies/:id`                             | public                       |                                                                   |
| `POST/PATCH/DELETE /movies[/:id]`                                    | admin                        |                                                                   |
| `GET /theatres?city`, `GET /theatres/:id`                            | public                       |                                                                   |
| `POST/PATCH/DELETE /theatres[/:id]`                                  | admin                        |                                                                   |
| `POST /theatres/:id/screens`                                         | admin                        | `{ name, rows, cols, premiumRows, reclinerRows }` generates seats |
| `PATCH/DELETE /screens/:id`, `GET /screens/:id/seats`                | admin / public               |                                                                   |
| `GET /shows?movieId&theatreId&city&date&upcoming` , `GET /shows/:id` | public                       |                                                                   |
| `POST/PATCH/DELETE /shows[/:id]`                                     | admin                        | end time comes from movie length; overlaps return 409             |
| `GET /shows/:id/seats`                                               | signed in                    | statuses: AVAILABLE, LOCKED, BOOKED, MINE                         |
| `POST/DELETE /shows/:id/locks`                                       | signed in                    | `{ seatIds }`                                                     |
| `POST /bookings`                                                     | signed in                    | `{ showId, seatIds, method: CARD\|UPI\|WALLET }`                  |
| `GET /bookings/me`, `GET /bookings/:id`, `POST /bookings/:id/cancel` | owner (staff/admin can read) |                                                                   |
| `GET /staff/shows/today`, `POST /staff/verify`                       | staff, admin                 | `{ bookingId }`: the QR code encodes the booking ID               |
| `GET /admin/dashboard?from&to`                                       | admin                        | revenue by day and movie, occupancy, upcoming shows               |

Pricing: regular seats cost the show's base price, Gold seats 1.5×, Premium seats 2×. (In the database and API, Gold is `PREMIUM` and Premium is `RECLINER`; `premiumRows` sets the Gold rows and `reclinerRows` the Premium back rows.)

## Configuration notes

- `TZ` sets the cinema's timezone. It defines "today" and the date filters (default `Asia/Kolkata`).
- Set `COOKIE_SECURE=true` when you serve the app over HTTPS.
- The QR code holds the booking ID, which is a non-sequential cuid. A phone or USB scanner can type it straight into the staff Door check field.
