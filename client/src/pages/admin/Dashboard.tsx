import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, qs } from '../../api/client';
import type { Dashboard } from '../../api/types';
import { dateLong, dateTime, money, ymd } from '../../api/format';
import { ErrorNote, Loading } from '../../components/RequireRole';

export function DashboardPage() {
  const [from, setFrom] = useState(() => ymd(new Date(Date.now() - 29 * 864e5)));
  const [to, setTo] = useState(() => ymd(new Date()));
  const q = useQuery({
    queryKey: ['dashboard', from, to],
    queryFn: () => api<{ data: Dashboard }>(`/admin/dashboard${qs({ from, to })}`),
  });
  const d = q.data?.data;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <h1 className="mr-auto text-3xl font-extrabold">Dashboard</h1>
        <label className="text-sm font-bold">
          From{' '}
          <input
            type="date"
            className="input mt-1"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="text-sm font-bold">
          To{' '}
          <input
            type="date"
            className="input mt-1"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>
      <ErrorNote error={q.error} />
      {!d ? (
        <Loading />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="panel">
              <p className="text-sm text-ink/60">Revenue in range</p>
              <p className="font-display text-4xl font-extrabold">{money(d.totals.revenue)}</p>
            </div>
            <div className="panel">
              <p className="text-sm text-ink/60">Confirmed bookings</p>
              <p className="font-display text-4xl font-extrabold">{d.totals.bookings}</p>
            </div>
          </div>

          <section className="panel">
            <h2 className="text-xl font-bold">Revenue by day</h2>
            {d.revenueByDay.length === 0 ? (
              <p className="mt-2 text-ink/70">No confirmed bookings in this range.</p>
            ) : (
              <DayBars rows={d.revenueByDay} />
            )}
          </section>

          <section className="panel">
            <h2 className="text-xl font-bold">Revenue by movie</h2>
            {d.revenueByMovie.length === 0 ? (
              <p className="mt-2 text-ink/70">No confirmed bookings in this range.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {d.revenueByMovie.map((m) => (
                  <li
                    key={m.movieId}
                    className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm"
                    title={`${m.title}: ${money(m.revenue)}, ${m.bookings} bookings`}
                  >
                    <span className="truncate font-bold">{m.title}</span>
                    <span
                      className="h-3 rounded-r bg-velvet"
                      style={{ width: `${(m.revenue / d.revenueByMovie[0].revenue) * 100}%` }}
                    />
                    <span className="tabular-nums">
                      {money(m.revenue)} <span className="text-ink/60">({m.bookings})</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <ShowTable
              title="Upcoming shows"
              rows={d.upcoming}
              empty="Nothing scheduled. Add shows from the Shows page."
            />
            <ShowTable
              title="Occupancy per show in range"
              rows={d.occupancy}
              empty="No shows in this range."
            />
          </div>
        </div>
      )}
    </>
  );
}

function DayBars({ rows }: { rows: Dashboard['revenueByDay'] }) {
  const max = Math.max(...rows.map((r) => r.revenue));
  return (
    <>
      <div
        className="mt-4 flex h-48 items-end gap-0.5 border-b border-mist"
        role="img"
        aria-label={`Daily revenue, highest ${money(max)}`}
      >
        {rows.map((r) => (
          <div key={r.date} className="group relative flex h-full max-w-12 flex-1 items-end" tabIndex={0}>
            <div
              className="w-full rounded-t bg-velvet group-hover:bg-velvet-deep"
              style={{ height: `${Math.max(2, (r.revenue / max) * 100)}%` }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white group-hover:block group-focus:block">
              {dateLong(r.date)}: {money(r.revenue)}, {r.bookings} bookings
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-ink/60">
        <span>{dateLong(rows[0].date)}</span>
        {rows.length > 1 && <span>{dateLong(rows[rows.length - 1].date)}</span>}
      </div>
    </>
  );
}

function ShowTable({ title, rows, empty }: { title: string; rows: Dashboard['upcoming']; empty: string }) {
  return (
    <section className="panel overflow-x-auto">
      <h2 className="text-xl font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-ink/70">{empty}</p>
      ) : (
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-ink/60">
            <tr>
              <th className="py-2">Show</th>
              <th className="py-2">Movie</th>
              <th className="w-36 py-2 text-right">Occupancy</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="border-t border-mist">
                <td className="py-2 pr-2">
                  {dateTime(s.startTime)}
                  <br />
                  <span className="text-ink/60">
                    {s.screen.theatre.name}, {s.screen.name}
                  </span>
                </td>
                <td className="py-2 pr-2">{s.movie.title}</td>
                <td className="py-2 text-right">
                  <span className="tabular-nums">{s.occupancy}%</span>{' '}
                  <span className="text-ink/60">
                    ({s.bookedSeats}/{s.screen.totalSeats})
                  </span>
                  <span className="mt-1 block h-1.5 rounded bg-mist">
                    <span className="block h-full rounded bg-velvet" style={{ width: `${s.occupancy}%` }} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
