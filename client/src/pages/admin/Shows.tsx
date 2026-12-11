import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { api, qs } from '../../api/client';
import type { Movie, Paged, Show, Theatre } from '../../api/types';
import { dateTime, money, toLocalInput } from '../../api/format';
import { Field } from '../../components/Field';
import { ErrorNote, Loading } from '../../components/RequireRole';
import { Pager } from '../../components/Pager';
import { useZodForm } from '../../hooks/useZodForm';
import { useRemove, useSave } from '../../hooks/useSave';

const schema = z.object({
  movieId: z.coerce.number().int().positive('Pick a movie'),
  screenId: z.coerce.number().int().positive('Pick a screen'),
  startTime: z
    .string()
    .min(1, 'Required')
    .transform((v) => new Date(v).toISOString()),
  basePrice: z.coerce.number().positive('Must be above 0'),
});

export function AdminShowsPage() {
  const [page, setPage] = useState(1);
  const [date, setDate] = useState('');
  const [editing, setEditing] = useState<Show | 'new' | null>(null);
  const q = useQuery({
    queryKey: ['shows', 'admin', page, date],
    queryFn: () =>
      api<Paged<Show>>(`/shows${qs({ page, date, upcoming: date ? undefined : 'true', limit: 25 })}`),
  });
  const remove = useRemove('/shows', ['shows']);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <h1 className="mr-auto text-3xl font-extrabold">Shows</h1>
        <label className="text-sm font-bold">
          Day{' '}
          <input
            type="date"
            className="input mt-1"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <button className="btn" onClick={() => setEditing('new')}>
          Schedule show
        </button>
      </div>
      {editing && <ShowForm show={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      <ErrorNote error={q.error || remove.error} />
      {q.isPending ? (
        <Loading />
      ) : q.data?.data.length === 0 ? (
        <p>No shows {date ? 'on this day' : 'coming up'}.</p>
      ) : (
        <div className="panel overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-mist text-ink/60">
              <tr>
                <th className="p-3">Starts</th>
                <th className="p-3">Movie</th>
                <th className="p-3">Screen</th>
                <th className="p-3">Base price</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {q.data?.data.map((s) => (
                <tr key={s.id} className="border-b border-mist last:border-0">
                  <td className="p-3 font-bold">{dateTime(s.startTime)}</td>
                  <td className="p-3">{s.movie.title}</td>
                  <td className="p-3">
                    {s.screen.theatre.name}, {s.screen.name}
                  </td>
                  <td className="p-3">{money(s.basePrice)}</td>
                  <td className="whitespace-nowrap p-3 text-right">
                    <button className="font-bold text-velvet underline" onClick={() => setEditing(s)}>
                      Edit
                    </button>
                    <button
                      className="ml-3 font-bold text-velvet underline"
                      onClick={() => confirm('Delete this show?') && remove.mutate(s.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {q.data && <Pager page={page} totalPages={q.data.meta.totalPages} onPage={setPage} />}
    </>
  );
}

function ShowForm({ show, onDone }: { show: Show | null; onDone: () => void }) {
  const { errors, parse, fail } = useZodForm(schema);
  const save = useSave('/shows', ['shows'], onDone);
  const movies = useQuery({
    queryKey: ['movies', 'all'],
    queryFn: () => api<Paged<Movie>>('/movies?limit=100'),
  });
  const theatres = useQuery({
    queryKey: ['theatres'],
    queryFn: () => api<Paged<Theatre>>('/theatres?limit=100'),
  });
  if (!movies.data || !theatres.data) return <Loading />;
  return (
    <form
      noValidate
      key={show?.id ?? 'new'}
      className="panel mb-6 grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const data = parse(e.currentTarget);
        if (data) save.mutate({ id: show?.id, body: data }, { onError: fail });
      }}
    >
      <h2 className="text-xl font-bold sm:col-span-2">{show ? 'Edit show' : 'Schedule a show'}</h2>
      <Field label="Movie" name="movieId" defaultValue={String(show?.movieId ?? '')} error={errors.movieId}>
        <option value="">Choose a movie</option>
        {movies.data.data.map((m) => (
          <option key={m.id} value={m.id}>
            {m.title} ({m.durationMins} min)
          </option>
        ))}
      </Field>
      <Field
        label="Screen"
        name="screenId"
        defaultValue={String(show?.screenId ?? '')}
        error={errors.screenId}
      >
        <option value="">Choose a screen</option>
        {theatres.data.data.map((t) => (
          <optgroup key={t.id} label={`${t.name}, ${t.city}`}>
            {t.screens?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.totalSeats} seats)
              </option>
            ))}
          </optgroup>
        ))}
      </Field>
      <Field
        label="Starts at"
        name="startTime"
        type="datetime-local"
        defaultValue={show ? toLocalInput(show.startTime) : ''}
        error={errors.startTime}
      />
      <Field
        label="Base price (₹)"
        name="basePrice"
        type="number"
        step="1"
        defaultValue={show ? Number(show.basePrice) : 250}
        error={errors.basePrice}
      />
      <p className="text-sm text-ink/60 sm:col-span-2">
        End time is set from the movie's length. Gold seats cost 1.5×, Premium seats 2×.
      </p>
      {errors.form && (
        <p role="alert" className="text-velvet sm:col-span-2">
          {errors.form}
        </p>
      )}
      <div className="flex gap-3 sm:col-span-2">
        <button className="btn" disabled={save.isPending}>
          {show ? 'Save changes' : 'Schedule show'}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
