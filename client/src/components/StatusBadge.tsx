import type { BookingStatus } from '../api/types';

const styles: Record<BookingStatus, string> = {
  CONFIRMED: 'bg-emerald-100 text-emerald-900',
  PENDING: 'bg-amber-100 text-amber-900',
  CANCELLED: 'bg-mist text-ink/70',
};

export const StatusBadge = ({ status }: { status: BookingStatus }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${styles[status]}`}>
    {status.charAt(0) + status.slice(1).toLowerCase()}
  </span>
);
