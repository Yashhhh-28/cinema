import { execSync } from 'node:child_process';
import './env';

export default function globalSetup() {
  // apply the real migrations; each test file clears rows itself (helpers.resetDb)
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
}
