import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Booking, ShowWithCount } from '../api/types';
import { dateTime, time } from '../api/format';
import { ErrorNote, Loading } from '../components/RequireRole';

type Verdict = { valid: boolean; reason: string | null; booking: Booking };

export function StaffPage() {
  const [code, setCode] = useState('');
  const today = useQuery({
    queryKey: ['staff-today'],
    queryFn: () => api<{ data: ShowWithCount[] }>('/staff/shows/today'),
    refetchInterval: 30_000,
  });
  const verify = useMutation({
    mutationFn: (bookingId: string) =>
      api<{ data: Verdict }>('/staff/verify', { method: 'POST', body: { bookingId } }),
  });
  const v = verify.data?.data;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
      <section>
        <h1 className="text-3xl font-extrabold">Door check</h1>
        <form
          className="panel mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) verify.mutate(code.trim());
          }}
        >
          <label htmlFor="code" className="block font-bold">
            Booking ID or scanned QR
          </label>
          {/* a USB / phone barcode scanner types the QR payload (the booking id) straight into this field */}
          <input
            id="code"
            className="input text-lg"
            autoFocus
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. cmj1x9…"
          />
          <button className="btn w-full" disabled={verify.isPending}>
            Check ticket
          </button>
        </form>
        <div className="mt-4" aria-live="polite">
          <ErrorNote error={verify.error} />
          {v && (
            <div
              className={`rounded-xl border-2 p-5 ${v.valid ? 'border-emerald-600 bg-emerald-50' : 'border-velvet bg-velvet/5'}`}
            >
              <p className={`text-2xl font-extrabold ${v.valid ? 'text-emerald-800' : 'text-velvet'}`}>
                {v.valid ? 'Valid ticket' : 'Do not admit'}
              </p>
              {v.reason && <p className="font-bold">{v.reason}</p>}
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-ink/60">Movie</dt>
                <dd className="font-bold">{v.booking.show.movie.title}</dd>
                <dt className="text-ink/60">Show</dt>
                <dd>{dateTime(v.booking.show.startTime)}</dd>
                <dt className="text-ink/60">Screen</dt>
                <dd>
                  {v.booking.show.screen.theatre.name}, {v.booking.show.screen.name}
                </dd>
                <dt className="text-ink/60">Seats</dt>
                <dd className="font-bold">
                  {v.booking.seats.map((s) => `${s.seat.row}${s.seat.number}`).join(', ')}
                </dd>
                <dt className="text-ink/60">Guest</dt>
                <dd>{v.booking.user.name}</dd>
              </dl>
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold">Today's shows</h2>
        <ErrorNote error={today.error} />
        {today.isPending ? (
          <Loading />
        ) : today.data?.data.length === 0 ? (
          <p className="mt-3">No shows scheduled today.</p>
        ) : (
          <div className="panel mt-4 overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-mist text-ink/60">
                <tr>
                  <th className="p-3">Time</th>
                  <th className="p-3">Movie</th>
                  <th className="p-3">Screen</th>
                  <th className="p-3 text-right">Booked</th>
                </tr>
              </thead>
              <tbody>
                {today.data?.data.map((s) => (
                  <tr key={s.id} className="border-b border-mist last:border-0">
                    <td className="p-3 font-bold">{time(s.startTime)}</td>
                    <td className="p-3">{s.movie.title}</td>
                    <td className="p-3">
                      {s.screen.theatre.name}, {s.screen.name}
                    </td>
                    <td className="p-3 text-right">
                      {s._count?.bookingSeats ?? 0} / {s.screen.totalSeats}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
