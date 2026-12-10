import { Prisma, SeatType } from '@prisma/client';

/** Seats for a rows x cols grid; the back rows are recliners, the rows in front of them premium. */
export function seatLayout(rows: number, cols: number, premiumRows = 0, reclinerRows = 0) {
  const seats: { row: string; number: number; type: SeatType }[] = [];
  for (let r = 0; r < rows; r++) {
    const type: SeatType =
      r >= rows - reclinerRows ? 'RECLINER' : r >= rows - reclinerRows - premiumRows ? 'PREMIUM' : 'REGULAR';
    for (let c = 1; c <= cols; c++) seats.push({ row: String.fromCharCode(65 + r), number: c, type });
  }
  return seats;
}

const MULTIPLIER: Record<SeatType, number> = { REGULAR: 1, PREMIUM: 1.5, RECLINER: 2 };

export const seatPrice = (base: Prisma.Decimal, type: SeatType) =>
  base.mul(MULTIPLIER[type]).toDecimalPlaces(2);
