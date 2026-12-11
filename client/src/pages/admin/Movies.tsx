import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '../../api/client';
import type { Movie, Paged } from '../../api/types';
import { Field } from '../../components/Field';
import { ErrorNote, Loading } from '../../components/RequireRole';
import { Pager } from '../../components/Pager';
import { useZodForm } from '../../hooks/useZodForm';
import { useRemove, useSave } from '../../hooks/useSave';

const schema = z.object({
  title: z.string().trim().min(1, 'Required'),
  description: z.string().trim().default(''),
  genre: z.string().trim().min(1, 'Required'),
  language: z.string().trim().min(1, 'Required'),
  durationMins: z.coerce.number().int().min(1, 'At least 1 minute').max(600),
  rating: z.coerce.number().min(0).max(10, '0 to 10'),
  posterUrl: z
    .union([z.string().url(), z.string().regex(/^\/[\w\-./]+$/)], 'Must be a URL or /path')
    .optional(),
  releaseDate: z.string().min(1, 'Required'),
});

export function AdminMoviesPage() {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Movie | 'new' | null>(null);
  const q = useQuery({
    queryKey: ['movies', 'admin', page],
    queryFn: () => api<Paged<Movie>>(`/movies?page=${page}&limit=20`),
  });
  const remove = useRemove('/movies', ['movies', 'filters']);

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Movies</h1>
        <button className="btn" onClick={() => setEditing('new')}>
          Add movie
        </button>
      </div>
      {editing && <MovieForm movie={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      <ErrorNote error={q.error || remove.error} />
      {q.isPending ? (
        <Loading />
      ) : (
        <div className="panel overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-mist text-ink/60">
              <tr>
                <th className="p-3">Title</th>
                <th className="p-3">Genre</th>
                <th className="p-3">Language</th>
                <th className="p-3">Length</th>
                <th className="p-3">Rating</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {q.data?.data.map((m) => (
                <tr key={m.id} className="border-b border-mist last:border-0">
                  <td className="p-3 font-bold">{m.title}</td>
                  <td className="p-3">{m.genre}</td>
                  <td className="p-3">{m.language}</td>
                  <td className="p-3">{m.durationMins} min</td>
                  <td className="p-3">{m.rating}</td>
                  <td className="whitespace-nowrap p-3 text-right">
                    <button className="font-bold text-velvet underline" onClick={() => setEditing(m)}>
                      Edit
                    </button>{' '}
                    <button
                      className="ml-3 font-bold text-velvet underline"
                      onClick={() => confirm(`Delete ${m.title}?`) && remove.mutate(m.id)}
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

function MovieForm({ movie, onDone }: { movie: Movie | null; onDone: () => void }) {
  const { errors, parse, fail } = useZodForm(schema);
  const save = useSave('/movies', ['movies', 'filters'], onDone);
  return (
    <form
      noValidate
      key={movie?.id ?? 'new'}
      className="panel mb-6 grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const data = parse(e.currentTarget);
        if (data)
          save.mutate(
            { id: movie?.id, body: { ...data, posterUrl: data.posterUrl ?? null } },
            { onError: fail },
          );
      }}
    >
      <h2 className="text-xl font-bold sm:col-span-2">{movie ? `Edit ${movie.title}` : 'New movie'}</h2>
      <Field label="Title" name="title" defaultValue={movie?.title} error={errors.title} />
      <Field label="Genre" name="genre" defaultValue={movie?.genre} error={errors.genre} />
      <Field label="Language" name="language" defaultValue={movie?.language} error={errors.language} />
      <Field
        label="Duration (minutes)"
        name="durationMins"
        type="number"
        defaultValue={movie?.durationMins}
        error={errors.durationMins}
      />
      <Field
        label="Rating (0–10)"
        name="rating"
        type="number"
        step="0.1"
        defaultValue={movie?.rating}
        error={errors.rating}
      />
      <Field
        label="Release date"
        name="releaseDate"
        type="date"
        defaultValue={movie?.releaseDate.slice(0, 10)}
        error={errors.releaseDate}
      />
      <Field
        label="Poster URL"
        name="posterUrl"

        defaultValue={movie?.posterUrl ?? ''}
        error={errors.posterUrl}
        className="sm:col-span-2"
      />
      <div className="sm:col-span-2">
        <label htmlFor="f-description" className="mb-1 block text-sm font-bold">
          Description
        </label>
        <textarea
          id="f-description"
          name="description"
          rows={3}
          className="input"
          defaultValue={movie?.description}
        />
      </div>
      {errors.form && (
        <p role="alert" className="text-velvet sm:col-span-2">
          {errors.form}
        </p>
      )}
      <div className="flex gap-3 sm:col-span-2">
        <button className="btn" disabled={save.isPending}>
          {movie ? 'Save changes' : 'Add movie'}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}
