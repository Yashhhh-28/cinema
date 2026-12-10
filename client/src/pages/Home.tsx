import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { api, qs } from '../api/client';
import type { Movie, Paged } from '../api/types';
import { dateLong, nextDays, ymd } from '../api/format';
import { ErrorNote, Loading } from '../components/RequireRole';
import { Pager } from '../components/Pager';

type Filters = { genres: string[]; languages: string[]; cities: string[] };

export function HomePage() {
  const [params, setParams] = useSearchParams();
  const f = Object.fromEntries(params) as Record<string, string>;
  const [search, setSearch] = useState(f.search ?? '');
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const filters = useQuery({
    queryKey: ['filters'],
    queryFn: () => api<{ data: Filters }>('/movies/filters'),
  });
  const movies = useQuery({
    queryKey: ['movies', f],
    queryFn: () => api<Paged<Movie>>(`/movies${qs({ ...f, limit: 12 })}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <section className="mb-8">
        <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
          Now showing in{' '}
          <label className="sr-only" htmlFor="city">
            City
          </label>
          <select
            id="city"
            value={f.city ?? ''}
            onChange={(e) => set('city', e.target.value)}
            className="cursor-pointer rounded-lg border-b-4 border-brass bg-transparent pr-1 text-velvet focus:outline-none"
          >
            <option value="">every city</option>
            {filters.data?.data.cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </h1>

        <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Show date">
          <DateChip label="Any day" active={!f.date} onClick={() => set('date', '')} />
          {nextDays(7).map((d, i) => (
            <DateChip
              key={ymd(d)}
              label={i === 0 ? 'Today' : dateLong(d.toISOString())}
              active={f.date === ymd(d)}
              onClick={() => set('date', ymd(d))}
            />
          ))}
        </div>

        <form
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            set('search', search.trim());
          }}
        >
          <input
            className="input"
            type="search"
            placeholder="Search by title"
            aria-label="Search by title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            aria-label="Genre"
            value={f.genre ?? ''}
            onChange={(e) => set('genre', e.target.value)}
          >
            <option value="">All genres</option>
            {filters.data?.data.genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select
            className="input"
            aria-label="Language"
            value={f.language ?? ''}
            onChange={(e) => set('language', e.target.value)}
          >
            <option value="">All languages</option>
            {filters.data?.data.languages.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </form>
      </section>

      <ErrorNote error={movies.error} />
      {movies.isPending ? (
        <Loading />
      ) : movies.data?.data.length === 0 ? (
        <p className="py-10 text-center">No movies match these filters. Try another day or city.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {movies.data?.data.map((m) => (
            <li key={m.id}>
              <Link to={`/movies/${m.id}${qs({ city: f.city, date: f.date })}`} className="group block">
                <div className="aspect-[2/3] overflow-hidden rounded-lg bg-mist">
                  {m.posterUrl && (
                    <img
                      src={m.posterUrl}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <h2 className="mt-2 text-lg font-bold leading-snug group-hover:text-velvet">{m.title}</h2>
                <p className="text-sm text-ink/70">
                  {m.genre}, {m.language}, {m.durationMins} min
                </p>
                <p className="text-sm font-bold">★ {m.rating.toFixed(1)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {movies.data && (
        <Pager
          page={movies.data.meta.page}
          totalPages={movies.data.meta.totalPages}
          onPage={(p) => set('page', String(p))}
        />
      )}
    </>
  );
}

function DateChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-bold ${active ? 'border-velvet bg-velvet text-white' : 'border-mist bg-white hover:border-velvet'}`}
    >
      {label}
    </button>
  );
}
