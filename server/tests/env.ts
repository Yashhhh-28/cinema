try {
  process.loadEnvFile();
} catch {
  /* CI: env comes from the environment */
}
const url = process.env.TEST_DATABASE_URL ?? 'mysql://root:root@localhost:3307/cinema_test';
// tests wipe tables: refuse anything that isn't clearly a test database
if (!/test/i.test(new URL(url).pathname))
  throw new Error(`TEST_DATABASE_URL must name a test database, got ${url}`);
process.env.DATABASE_URL = url;
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ??= 'test-access';
process.env.JWT_REFRESH_SECRET ??= 'test-refresh';
