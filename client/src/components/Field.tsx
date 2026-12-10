import type { InputHTMLAttributes, ReactNode } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  error?: string;
  children?: ReactNode;
};

/** Labelled input; pass <option> children to render a select instead. */
export function Field({ label, name, error, children, className = '', ...rest }: Props) {
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-bold">
        {label}
      </label>
      {children ? (
        <select
          id={id}
          name={name}
          className="input"
          defaultValue={rest.defaultValue as string}
          aria-invalid={!!error}
        >
          {children}
        </select>
      ) : (
        <input
          id={id}
          name={name}
          className="input"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-e` : undefined}
          {...rest}
        />
      )}
      {error && (
        <p id={`${id}-e`} className="mt-1 text-sm text-velvet">
          {error}
        </p>
      )}
    </div>
  );
}
