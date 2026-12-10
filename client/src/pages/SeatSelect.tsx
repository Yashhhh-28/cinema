import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Booking, Seat, SeatMap } from '../api/types';
import { dateTime, money } from '../api/format';
import { useCountdown } from '../hooks/useCountdown';
import { ErrorNote, Loading } from '../components/RequireRole';

const METHODS = [
  ['UPI', 'UPI'],
  ['CARD', 'Card'],
  ['WALLET', 'Wallet'],
] as const;

const seatStyle: Record<Seat['status'], string> = {
  AVAILABLE: 'bg-white border-2 hover:border-velvet hover:bg-velvet/10',
  MINE: 'bg-brass border-2 border-brass text-ink',
  LOCKED: 'bg-booked/40 border-2 border-transparent cursor-not-allowed',
  BOOKED: 'bg-booked border-2 border-booked cursor-not-allowed text-white/80',
};
// available seats show their class by border colour; others by state
const availableBorder = {
  REGULAR: 'border-ink/25',
  PREMIUM: 'border-brass',
  RECLINER: 'border-brass bg-brass/15',
};
const typeLabel = { REGULAR: 'Regular', PREMIUM: 'Premium', RECLINER: 'Recliner' };

export function SeatSelectPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [method, setMethod] = useState<(typeof METHODS)[number][0]>('UPI');
  const key = ['seatmap', id];

  // poll so seats taken by others show up while you choose
  const map = useQuery({
    queryKey: key,
    queryFn: () => api<{ data: SeatMap }>(`/shows/${id}/seats`),
    refetchInterval: 5000,
  });
  const seats = map.data?.data.seats ?? [];
  const mine = seats.filter((s) => s.status === 'MINE');
  const left = useCountdown(map.data?.data.lockExpiresAt ?? null);

  const hold = useMutation({
    mutationFn: (seatIds: number[]) =>
      seatIds.length
        ? api(`/shows/${id}/locks`, { method: 'POST', body: { seatIds } })
        : api(`/shows/${id}/locks`, { method: 'DELETE' }),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const pay = useMutation({
    mutationFn: () =>
      api<{ data: Booking }>('/bookings', {
        method: 'POST',
        body: { showId: Number(id), seatIds: mine.map((s) => s.id), method },
      }),
    onSuccess: ({ data }) => {
      qc.invalidateQueries({ queryKey: ['bookings'] });
      navigate(`/tickets/${data.id}`);
    },
    onError: () => qc.invalidateQueries({ queryKey: key }),
  });

  if (map.isPending) return <Loading />;
  if (map.error) return <ErrorNote error={map.error} />;
  const { show } = map.data.data;

  const toggle = (s: Seat) => {
    if (s.status === 'BOOKED' || s.status === 'LOCKED' || hold.isPending) return;
    const ids = mine.map((m) => m.id);
    hold.mutate(s.status === 'MINE' ? ids.filter((x) => x !== s.id) : [...ids, s.id]);
  };

  const rows = [...Map.groupBy(seats, (s) => s.row)];
  const total = mine.reduce((sum, s) => sum + Number(s.price), 0);
  const expired = left === 0 && mine.length > 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <section aria-labelledby="seat-h" className="min-w-0">
        <h1 id="seat-h" className="text-3xl font-extrabold">
          {show.movie.title}
        </h1>
        <p className="mt-1 text-ink/70">
          {show.screen.theatre.name}, {show.screen.name}. {dateTime(show.startTime)}
        </p>

        <div className="mt-8 overflow-x-auto rounded-2xl bg-velvet-deep px-4 pb-8 pt-6 text-white">
          <div className="mx-auto mb-10 max-w-md">
            <div className="screen-arc" />
            <p className="-mt-6 text-center text-sm text-white/70">Screen this way</p>
          </div>
          <div className="mx-auto w-max space-y-2">
            {rows.map(([row, rs]) => (
              <div key={row} className="flex items-center gap-1.5">
                <span className="w-5 text-right text-xs font-bold text-white/60" aria-hidden>
                  {row}
                </span>
                {rs!.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => toggle(s)}
                    disabled={s.status === 'BOOKED' || s.status === 'LOCKED'}
                    aria-pressed={s.status === 'MINE'}
                    aria-label={`Row ${s.row} seat ${s.number}, ${typeLabel[s.type]}, ${money(s.price)}, ${s.status.toLowerCase()}`}
                    title={`${s.row}${s.number} ${typeLabel[s.type]} ${money(s.price)}`}
                    className={`seat h-7 w-7 text-[10px] font-bold text-ink/60 sm:h-8 sm:w-8 ${seatStyle[s.status]} ${s.type === 'RECLINER' ? 'sm:w-10' : ''} ${s.status === 'AVAILABLE' ? availableBorder[s.type] : ''}`}
                  >
                    {s.number}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-white/80">
            <Legend cls={seatStyle.AVAILABLE + ' ' + availableBorder.REGULAR} label="Regular" />
            <Legend cls={seatStyle.MINE} label="Your seats" />
            <Legend cls={seatStyle.LOCKED} label="Held by someone" />
            <Legend cls={seatStyle.BOOKED} label="Booked" />
            <Legend cls={seatStyle.AVAILABLE + ' ' + availableBorder.PREMIUM} label="Premium 1.5×" />
            <Legend cls={seatStyle.AVAILABLE + ' ' + availableBorder.RECLINER} label="Recliner 2×" />
          </ul>
        </div>
      </section>

      <aside className="panel h-fit lg:sticky lg:top-6" aria-live="polite">
        <h2 className="text-xl font-bold">Your seats</h2>
        {mine.length === 0 ? (
          <p className="mt-2 text-ink/70">Tap seats on the map to hold them for 10 minutes.</p>
        ) : (
          <>
            <ul className="mt-3 space-y-1">
              {mine.map((s) => (
                <li key={s.id} className="flex justify-between">
                  <span>
                    {s.row}
                    {s.number} <span className="text-ink/60">{typeLabel[s.type]}</span>
                  </span>
                  <span>{money(s.price)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-mist pt-3 text-lg font-bold">
              <span>Total</span>
              <span>{money(total)}</span>
            </p>
            <p
              className={`mt-2 text-sm ${left !== null && left < 60 ? 'font-bold text-velvet' : 'text-ink/70'}`}
            >
              {expired
                ? 'Your hold expired. Pick your seats again.'
                : `Held for ${Math.floor((left ?? 0) / 60)}:${String((left ?? 0) % 60).padStart(2, '0')}`}
            </p>
            <fieldset className="mt-4">
              <legend className="mb-2 text-sm font-bold">Pay with</legend>
              <div className="grid grid-cols-3 gap-2">
                {METHODS.map(([v, label]) => (
                  <label
                    key={v}
                    className={`cursor-pointer rounded-lg border-2 py-2 text-center text-sm font-bold ${method === v ? 'border-velvet bg-velvet/5' : 'border-mist'}`}
                  >
                    <input
                      type="radio"
                      name="method"
                      value={v}
                      checked={method === v}
                      onChange={() => setMethod(v)}
                      className="sr-only"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <button
              className="btn mt-4 w-full"
              disabled={pay.isPending || expired}
              onClick={() => pay.mutate()}
            >
              {pay.isPending ? 'Processing payment…' : `Pay ${money(total)}`}
            </button>
            <p className="mt-2 text-xs text-ink/60">Test mode: no real money is charged.</p>
          </>
        )}
        <div className="mt-3 space-y-2">
          <ErrorNote error={hold.error} />
          <ErrorNote error={pay.error} />
        </div>
      </aside>
    </div>
  );
}

const Legend = ({ cls, label }: { cls: string; label: string }) => (
  <li className="flex items-center gap-2">
    <span className={`seat inline-block h-4 w-4 ${cls}`} aria-hidden />
    {label}
  </li>
);
