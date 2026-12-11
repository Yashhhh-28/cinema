import { Prisma, SeatType } from '@prisma/client';

const WING = 3; // side block width on Gold rows; each block sits behind a one-column aisle

/**
 * Cinema layout, front (nearest the screen) to back:
 *   Regular rows  - centre block of `cols` seats
 *   Gold rows     - (PREMIUM) centre block; every row but the front one adds a 3-seat block on each side
 *   Premium rows  - (RECLINER) one wide centred block of cols + 4 seats
 * Rows are lettered from the back (A = last row). `col` is the grid column, so aisles are empty columns;
 * the grid is cols + 8 wide. Seats are numbered 1..n left to right across the whole row.
 */
export function seatLayout(rows: number, cols: number, premiumRows = 0, reclinerRows = 0) {
  const seats: { row: string; number: number; col: number; type: SeatType }[] = [];
  const firstGold = rows - reclinerRows - premiumRows;
  const centre = Array.from({ length: cols }, (_, i) => WING + 2 + i);
  const leftWing = Array.from({ length: WING }, (_, i) => 1 + i);
  const rightWing = leftWing.map((c) => c + cols + WING + 2);
  const wide = Array.from({ length: cols + 4 }, (_, i) => WING + i);

  for (let r = 0; r < rows; r++) {
    const type: SeatType = r >= rows - reclinerRows ? 'RECLINER' : r >= firstGold ? 'PREMIUM' : 'REGULAR';
    const columns =
      type === 'RECLINER'
        ? wide
        : type === 'PREMIUM' && r > firstGold
          ? [...leftWing, ...centre, ...rightWing]
          : centre;
    const row = String.fromCharCode(65 + rows - 1 - r);
    columns.forEach((col, i) => seats.push({ row, number: i + 1, col, type }));
  }
  return seats;
}

const MULTIPLIER: Record<SeatType, number> = { REGULAR: 1, PREMIUM: 1.5, RECLINER: 2 };

export const seatPrice = (base: Prisma.Decimal, type: SeatType) =>
  base.mul(MULTIPLIER[type]).toDecimalPlaces(2);
