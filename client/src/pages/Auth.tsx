import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext';
import { useZodForm } from '../hooks/useZodForm';
import { Field } from '../components/Field';
import type { User } from '../api/types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
const registerSchema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters'),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
});

const home = (u: User) => (u.role === 'ADMIN' ? '/admin' : u.role === 'STAFF' ? '/staff' : '/');

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const { errors, parse, fail } = useZodForm(loginSchema);
  const [busy, setBusy] = useState(false);
  return (
    <AuthCard
      title="Sign in"
      foot={
        <>
          New here?{' '}
          <Link className="font-bold text-velvet underline" to="/register">
            Create an account
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = parse(e.currentTarget);
          if (!data) return;
          setBusy(true);
          try {
            const u = await login(data.email, data.password);
            navigate(from ?? home(u), { replace: true });
          } catch (err) {
            fail(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          error={errors.password}
        />
        {errors.form && (
          <p role="alert" className="text-velvet">
            {errors.form}
          </p>
        )}
        <button className="btn w-full" disabled={busy}>
          Sign in
        </button>
      </form>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { errors, parse, fail } = useZodForm(registerSchema);
  const [busy, setBusy] = useState(false);
  return (
    <AuthCard
      title="Create an account"
      foot={
        <>
          Already have one?{' '}
          <Link className="font-bold text-velvet underline" to="/login">
            Sign in
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = parse(e.currentTarget);
          if (!data) return;
          setBusy(true);
          try {
            await register(data.name, data.email, data.password);
            navigate('/', { replace: true });
          } catch (err) {
            fail(err);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Name" name="name" autoComplete="name" error={errors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          error={errors.password}
        />
        {errors.form && (
          <p role="alert" className="text-velvet">
            {errors.form}
          </p>
        )}
        <button className="btn w-full" disabled={busy}>
          Create account
        </button>
      </form>
    </AuthCard>
  );
}

function AuthCard({
  title,
  foot,
  children,
}: {
  title: string;
  foot: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="mb-6 text-3xl font-extrabold">{title}</h1>
      <div className="panel">{children}</div>
      <p className="mt-4 text-center text-sm">{foot}</p>
    </div>
  );
}
