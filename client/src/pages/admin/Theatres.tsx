import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '../../api/client';
import type { Paged, Theatre } from '../../api/types';
import { Field } from '../../components/Field';
import { ErrorNote, Loading } from '../../components/RequireRole';
import { useZodForm } from '../../hooks/useZodForm';
import { useRemove, useSave } from '../../hooks/useSave';

const theatreSchema = z.object({
  name: z.string().trim().min(1, 'Required'),
  city: z.string().trim().min(1, 'Required'),
  address: z.string().trim().min(1, 'Required'),
});
const screenSchema = z
  .object({
    name: z.string().trim().min(1, 'Required'),
    rows: z.coerce.number().int().min(1).max(26, 'Up to 26 rows (A–Z)'),
    cols: z.coerce.number().int().min(1).max(40, 'Up to 40 seats per row'),
    premiumRows: z.coerce.number().int().min(0).default(0),
    reclinerRows: z.coerce.number().int().min(0).default(0),
  })
  .refine((s) => s.premiumRows + s.reclinerRows <= s.rows, {
    message: 'More special rows than total rows',
    path: ['premiumRows'],
  });

export function AdminTheatresPage() {
  const [editing, setEditing] = useState<Theatre | 'new' | null>(null);
  const q = useQuery({ queryKey: ['theatres'], queryFn: () => api<Paged<Theatre>>('/theatres?limit=100') });
  const remove = useRemove('/theatres', ['theatres', 'filters']);
  const removeScreen = useRemove('/screens', ['theatres']);

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Theatres</h1>
        <button className="btn" onClick={() => setEditing('new')}>
          Add theatre
        </button>
      </div>
      {editing && (
        <TheatreForm theatre={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      )}
      <ErrorNote error={q.error || remove.error || removeScreen.error} />
      {q.isPending ? (
        <Loading />
      ) : (
        <ul className="space-y-4">
          {q.data?.data.map((t) => (
            <li key={t.id} className="panel">
              <div className="flex flex-wrap items-start gap-3">
                <div className="mr-auto">
                  <h2 className="text-xl font-bold">{t.name}</h2>
                  <p className="text-sm text-ink/70">
                    {t.address}, {t.city}
                  </p>
                </div>
                <button className="font-bold text-velvet underline" onClick={() => setEditing(t)}>
                  Edit
                </button>
                <button
                  className="font-bold text-velvet underline"
                  onClick={() => confirm(`Delete ${t.name} and its screens?`) && remove.mutate(t.id)}
                >
                  Delete
                </button>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {t.screens?.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-lg bg-paper px-3 py-1.5 text-sm">
                    <span className="font-bold">{s.name}</span> {s.totalSeats} seats
                    <button
                      aria-label={`Delete ${s.name}`}
                      className="text-velvet"
                      onClick={() => confirm(`Delete ${s.name}?`) && removeScreen.mutate(s.id)}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
              <ScreenForm theatreId={t.id} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function TheatreForm({ theatre, onDone }: { theatre: Theatre | null; onDone: () => void }) {
  const { errors, parse, fail } = useZodForm(theatreSchema);
  const save = useSave('/theatres', ['theatres', 'filters'], onDone);
  return (
    <form
      noValidate
      key={theatre?.id ?? 'new'}
      className="panel mb-6 grid gap-4 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = parse(e.currentTarget);
        if (data) save.mutate({ id: theatre?.id, body: data }, { onError: fail });
      }}
    >
      <Field label="Name" name="name" defaultValue={theatre?.name} error={errors.name} />
      <Field label="City" name="city" defaultValue={theatre?.city} error={errors.city} />
      <Field label="Address" name="address" defaultValue={theatre?.address} error={errors.address} />
      {errors.form && (
        <p role="alert" className="text-velvet sm:col-span-3">
          {errors.form}
        </p>
      )}
      <div className="flex gap-3 sm:col-span-3">
        <button className="btn" disabled={save.isPending}>
          {theatre ? 'Save changes' : 'Add theatre'}
        </button>
        <button type="button" className="btn-ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function ScreenForm({ theatreId }: { theatreId: number }) {
  const [open, setOpen] = useState(false);
  const { errors, parse, fail } = useZodForm(screenSchema);
  const save = useSave(`/theatres/${theatreId}/screens`, ['theatres'], () => setOpen(false));
  if (!open)
    return (
      <button className="mt-3 text-sm font-bold text-velvet underline" onClick={() => setOpen(true)}>
        Add screen
      </button>
    );
  return (
    <form
      noValidate
      className="mt-4 grid gap-3 border-t border-mist pt-4 sm:grid-cols-5"
      onSubmit={(e) => {
        e.preventDefault();
        const data = parse(e.currentTarget);
        if (data) save.mutate({ body: data }, { onError: fail });
      }}
    >
      <Field label="Screen name" name="name" error={errors.name} />
      <Field label="Rows" name="rows" type="number" defaultValue={8} error={errors.rows} />
      <Field label="Seats per row" name="cols" type="number" defaultValue={12} error={errors.cols} />
      <Field
        label="Premium rows"
        name="premiumRows"
        type="number"
        defaultValue={2}
        error={errors.premiumRows}
      />
      <Field
        label="Recliner rows (back)"
        name="reclinerRows"
        type="number"
        defaultValue={1}
        error={errors.reclinerRows}
      />
      {errors.form && (
        <p role="alert" className="text-velvet sm:col-span-5">
          {errors.form}
        </p>
      )}
      <div className="flex gap-3 sm:col-span-5">
        <button className="btn" disabled={save.isPending}>
          Create screen and seats
        </button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
