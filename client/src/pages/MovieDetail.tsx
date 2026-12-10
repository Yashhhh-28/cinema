import { Link, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api, qs } from '../api/client';
import type { Movie, Paged, Show } from '../api/types';
import { dateLong, money, nextDays, time, ymd } from '../api/format';
import { ErrorNote, Loading } from '../components/RequireRole';

export function MovieDetailPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') || ymd(new Date());
  const city = params.get('city') ?? '';

  const movie = useQuery({ queryKey: ['movie', id], queryFn: () => api<{ data: Movie }>(`/movies/${id}`) });
  const shows = useQuery({
    queryKey: ['shows', id, date, city],
    queryFn: () => api<Paged<Show>>(`/shows${qs({ movieId: id, date, city, upcoming: 'true', limit: 100 })}`),
  });

  if (movie.isPending) return <Loading />;
  if (movie.error) return <ErrorNote error={movie.error} />;
  const m = movie.data.data;

  // group showtimes by theatre
  const byTheatre = new Map<number, { name: string; city: string; shows: Show[] }>();
  for (const s of shows.data?.data ?? []) {
    const t = s.screen.theatre;
    const g = byTheatre.get(t.id) ?? { name: t.name, city: t.city, shows: [] };
    g.shows.push(s);
    byTheatre.set(t.id, g);
  }

  return (
    <div className="grid gap-8 md:grid-cols-[240px_1fr]">
      <div className="aspect-[2/3] max-w-[240px] overflow-hidden rounded-xl bg-mist">
        {m.posterUrl && (
          <img src={m.posterUrl} alt={`${m.title} poster`} className="h-full w-full object-cover" />
        )}
      </div>
      <div>
        <h1 className="text-4xl font-extrabold">{m.title}</h1>
        <p className="mt-2 text-ink/70">
          {m.genre}, {m.language}, {m.durationMins} min, ★ {m.rating.toFixed(1)}
        </p>
        <p className="mt-4 max-w-prose leading-relaxed">{m.description}</p>

        <h2 className="mt-10 text-2xl font-bold">Showtimes</h2>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Show date">
          {nextDays(7).map((d, i) => {
            const active = ymd(d) === date;
            return (
              <button
                key={ymd(d)}
                aria-pressed={active}
                onClick={() => setParams({ ...Object.fromEntries(params), date: ymd(d) }, { replace: true })}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold ${active ? 'border-velvet bg-velvet text-white' : 'border-mist bg-white hover:border-velvet'}`}
              >
                {i === 0 ? 'Today' : dateLong(d.toISOString())}
              </button>
            );
          })}
        </div>

        <ErrorNote error={shows.error} />
        {shows.isPending ? (
          <Loading />
        ) : byTheatre.size === 0 ? (
          <p className="mt-6">No upcoming shows on this day{city && ` in ${city}`}. Pick another date.</p>
        ) : (
          <ul className="mt-6 space-y-5">
            {[...byTheatre].map(([tid, t]) => (
              <li key={tid} className="panel">
                <h3 className="text-lg font-bold">{t.name}</h3>
                <p className="text-sm text-ink/70">{t.city}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {t.shows.map((s) => (
                    <Link
                      key={s.id}
                      to={`/shows/${s.id}`}
                      className="rounded-lg border-2 border-velvet/30 px-3 py-1.5 text-center hover:border-velvet"
                    >
                      <span className="block font-bold">{time(s.startTime)}</span>
                      <span className="block text-xs text-ink/70">
                        {s.screen.name}, from {money(s.basePrice)}
                      </span>
                    </Link>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
