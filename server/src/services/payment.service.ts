import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

export const PAYMENT_METHODS = ['CARD', 'UPI', 'WALLET'] as const;

/** Mock gateway. Swap the body for a real provider SDK call; callers already handle declines. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function charge(amount: Prisma.Decimal, method: (typeof PAYMENT_METHODS)[number]) {
  return { ok: true, ref: `MOCK-${randomUUID()}` };
}
