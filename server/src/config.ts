try {
  process.loadEnvFile(); // .env for local dev; never overrides vars already set (docker, tests)
} catch {
  /* no .env file: rely on the environment */
}

const need = (key: string) => {
  const v = process.env[key];
  if (!v) throw new Error(`Missing env var ${key}`);
  return v;
};

export const config = {
  port: Number(process.env.PORT ?? 4000),
  accessSecret: need('JWT_ACCESS_SECRET'),
  refreshSecret: need('JWT_REFRESH_SECRET'),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  lockMs: 10 * 60 * 1000,
  pendingBookingMs: 15 * 60 * 1000,
};
