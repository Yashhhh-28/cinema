import { useState } from 'react';
import type { z } from 'zod';
import { ApiError } from '../api/client';

/** Validates a <form> against a Zod schema; also maps server validation details onto fields. */
export function useZodForm<S extends z.ZodType>(schema: S) {
  const [errors, setErrors] = useState<Record<string, string>>({});

  const parse = (form: HTMLFormElement): z.infer<S> | null => {
    const raw = Object.fromEntries([...new FormData(form)].filter(([, v]) => v !== ''));
    const r = schema.safeParse(raw);
    if (r.success) {
      setErrors({});
      return r.data;
    }
    setErrors(
      Object.fromEntries(r.error.issues.reverse().map((i) => [String(i.path[0] ?? 'form'), i.message])),
    );
    return null;
  };

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.details.length)
      setErrors(Object.fromEntries(e.details.map((d) => [d.path || 'form', d.message])));
    else setErrors({ form: e instanceof Error ? e.message : 'Something went wrong' });
  };

  return { errors, parse, fail, setErrors };
}
