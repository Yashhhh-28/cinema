import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api/client';
import type { Booking } from '../api/types';
import { dateLong, money, time } from '../api/format';
import { ErrorNote, Loading } from '../components/RequireRole';
import { StatusBadge } from '../components/StatusBadge';

export function TicketPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['booking', id], queryFn: () => api<{ data: Booking }>(`/bookings/${id}`) });
  const cancel = useCancel(() => qc.invalidateQueries({ queryKey: ['booking', id] }));

  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorNote error={q.error} />;
  const b = q.data.data;
  const s = b.show;
  const cancellable = b.status === 'CONFIRMED' && new Date(s.startTime) > new Date();

  return (
    <div className="mx-auto max-w-md">
      <Link to="/bookings" className="text-sm font-bold text-velvet underline">
        All my tickets
      </Link>
      <article className="mt-4 overflow-hidden rounded-2xl bg-white shadow-[0_1px_0_var(--color-mist)]">
        <div className="bg-velvet-deep p-6 text-white">
          <h1 className="text-3xl font-extrabold leading-tight">{s.movie.title}</h1>
          <p className="mt-1 text-white/75">
            {s.movie.language}, {s.movie.durationMins} min
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-4 p-6">
          <Item k="Date" v={dateLong(s.startTime)} />
          <Item k="Time" v={time(s.startTime)} />
          <Item k="Cinema" v={s.screen.theatre.name} />
          <Item k="Screen" v={s.screen.name} />
          <Item k="Seats" v={b.seats.map((x) => `${x.seat.row}${x.seat.number}`).join(', ')} />
          <Item k="Paid" v={money(b.totalAmount)} />
        </dl>
        <div className="perforated" aria-hidden />
        <div className="flex flex-col items-center gap-3 p-6">
          {b.status === 'CONFIRMED' ? (
            <QRCodeSVG value={b.id} size={180} level="M" title="Ticket QR code" />
          ) : (
            <StatusBadge status={b.status} />
          )}
          <p className="text-sm text-ink/70">
            Booking ID <span className="font-bold text-ink">{b.id}</span>
          </p>
          <p className="text-xs text-ink/60">Show this code at the door.</p>
        </div>
      </article>
      {cancellable && (
        <button
          className="btn-ghost mt-4 w-full"
          disabled={cancel.isPending}
          onClick={() => confirm('Cancel this booking? You will be refunded in full.') && cancel.mutate(b.id)}
        >
          Cancel booking
        </button>
      )}
      <div className="mt-3">
        <ErrorNote error={cancel.error} />
      </div>
    </div>
  );
}

const Item = ({ k, v }: { k: string; v: string }) => (
  <div>
    <dt className="text-sm text-ink/60">{k}</dt>
    <dd className="font-bold">{v}</dd>
  </div>
);

export function useCancel(onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/bookings/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] });
      onDone();
    },
  });
}
