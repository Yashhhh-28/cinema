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
  AVAILABLE: 'bg-[#8b8e95] text-[#2b2c30] hover:bg-white',
  MINE: 'bg-[#f2c230] text-[#2b2c30]',
  LOCKED: 'bg-[#55575d] text-white/40 cursor-not-allowed',
  BOOKED: 'bg-[#2f6fe0] text-white/80 cursor-not-allowed',
};
// DB enum names predate the tier names: PREMIUM seats are the Gold tier, RECLINER the Premium tier
const typeLabel = { REGULAR: 'Regular', PREMIUM: 'Gold', RECLINER: 'Premium' };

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

  // front row (highest letter) nearest the screen; legacy seats without a grid column fall back to their number
  const rows = [...Map.groupBy(seats, (s) => s.row)].sort(([a], [b]) => b.localeCompare(a));
  const colOf = (s: Seat) => s.col || s.number;
  const width = Math.max(1, ...seats.map(colOf));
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

        <div className="mt-8 overflow-x-auto rounded-2xl bg-[#2b2c30] px-4 pb-8 pt-6 text-white">
          <div className="mx-auto mb-8 max-w-lg">
            <div className="screen-arc" />
            <p className="-mt-3 text-center font-display text-2xl font-bold tracking-wide text-[#f2c230]">
              SCREEN
            </p>
          </div>
          <div
            className="mx-auto grid w-max items-center gap-1 [--seat:1.5rem] sm:[--seat:1.625rem]"
            style={{ gridTemplateColumns: `1.5rem repeat(${width}, var(--seat))` }}
          >
            {rows.map(([row, rs], i) => {
              const type = rs![0].type;
              const newTier = i === 0 || rows[i - 1][1]![0].type !== type;
              return [
                newTier && (
                  <p
                    key={`tier-${row}`}
                    className="pb-1 pt-4 text-center text-sm font-bold tracking-wide text-[#f2c230]"
                    style={{ gridColumn: '1 / -1' }}
                  >
                    {typeLabel[type].toUpperCase()}{' '}
                    <span className="font-normal text-white/60">{money(rs![0].price)}</span>
                  </p>
                ),
                <span
                  key={`label-${row}`}
                  className="text-center text-xs font-bold text-white/60"
                  style={{ gridColumn: 1 }}
                  aria-hidden
                >
                  {row}
                </span>,
                ...rs!.map((s) => (
                  <button
                    key={s.id}
                    style={{ gridColumn: colOf(s) + 1, gridRow: 'span 1' }}
                    onClick={() => toggle(s)}
                    disabled={s.status === 'BOOKED' || s.status === 'LOCKED'}
                    aria-pressed={s.status === 'MINE'}
                    aria-label={`Row ${s.row} seat ${s.number}, ${typeLabel[s.type]}, ${money(s.price)}, ${s.status.toLowerCase()}`}
                    title={`${s.row}${s.number} ${typeLabel[s.type]} ${money(s.price)}`}
                    className={`seat h-(--seat) w-(--seat) text-[9px] font-bold sm:text-[10px] ${seatStyle[s.status]}`}
                  >
                    {s.number}
                  </button>
                )),
              ];
            })}
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/80">
            <Legend cls={seatStyle.AVAILABLE} label="Available" />
            <Legend cls={seatStyle.BOOKED} label="Occupied" />
            <Legend cls={seatStyle.MINE} label="Selected" />
            <Legend cls={seatStyle.LOCKED} label="On hold" />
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
