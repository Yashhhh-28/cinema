import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Booking, Paged } from '../api/types';
import { dateTime, money } from '../api/format';
import { ErrorNote, Loading } from '../components/RequireRole';
import { Pager } from '../components/Pager';
import { StatusBadge } from '../components/StatusBadge';
import { useCancel } from './Ticket';

export function MyBookingsPage() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['bookings', page],
    queryFn: () => api<Paged<Booking>>(`/bookings/me?page=${page}&limit=10`),
  });
  const cancel = useCancel(() => {});

  return (
    <>
      <h1 className="mb-6 text-3xl font-extrabold">My tickets</h1>
      <ErrorNote error={q.error || cancel.error} />
      {q.isPending ? (
        <Loading />
      ) : q.data?.data.length === 0 ? (
        <p>
          No bookings yet.{' '}
          <Link to="/" className="font-bold text-velvet underline">
            Find a movie
          </Link>
        </p>
      ) : (
        <ul className="space-y-3">
          {q.data?.data.map((b) => (
            <li key={b.id} className="panel flex flex-wrap items-center gap-4">
              <div className="min-w-0 flex-1">
                <Link to={`/tickets/${b.id}`} className="text-lg font-bold hover:text-velvet">
                  {b.show.movie.title}
                </Link>
                <p className="text-sm text-ink/70">
                  {dateTime(b.show.startTime)}. {b.show.screen.theatre.name}, {b.show.screen.name}. Seats{' '}
                  {b.seats.map((s) => `${s.seat.row}${s.seat.number}`).join(', ')}
                </p>
              </div>
              <span className="font-bold">{money(b.totalAmount)}</span>
              <StatusBadge status={b.status} />
              {b.status === 'CONFIRMED' && new Date(b.show.startTime) > new Date() && (
                <button
                  className="btn-ghost text-sm"
                  disabled={cancel.isPending}
                  onClick={() =>
                    confirm('Cancel this booking? You will be refunded in full.') && cancel.mutate(b.id)
                  }
                >
                  Cancel
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {q.data && <Pager page={page} totalPages={q.data.meta.totalPages} onPage={setPage} />}
    </>
  );
}
