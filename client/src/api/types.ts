export type Role = 'ADMIN' | 'STAFF' | 'CUSTOMER';
export type User = { id: number; name: string; email: string; role: Role; createdAt: string };
export type Paged<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type Movie = {
  id: number;
  title: string;
  description: string;
  genre: string;
  language: string;
  durationMins: number;
  rating: number;
  posterUrl: string | null;
  releaseDate: string;
};
export type Theatre = { id: number; name: string; city: string; address: string; screens?: Screen[] };
export type Screen = { id: number; theatreId: number; name: string; totalSeats: number };
export type Show = {
  id: number;
  movieId: number;
  screenId: number;
  startTime: string;
  endTime: string;
  basePrice: string;
  movie: Movie;
  screen: { id: number; name: string; totalSeats: number; theatre: Theatre };
};
export type SeatType = 'REGULAR' | 'PREMIUM' | 'RECLINER';
export type SeatStatus = 'AVAILABLE' | 'LOCKED' | 'BOOKED' | 'MINE';
export type Seat = {
  id: number;
  row: string;
  number: number;
  col: number;
  type: SeatType;
  price: string;
  status: SeatStatus;
};
export type SeatMap = { show: Show; seats: Seat[]; lockExpiresAt: string | null };

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED';
export type Booking = {
  id: string;
  status: BookingStatus;
  totalAmount: string;
  createdAt: string;
  show: Show;
  seats: { id: number; price: string; seat: { row: string; number: number; type: SeatType } }[];
  payment: { method: string; status: string; transactionRef: string } | null;
  user: { id: number; name: string; email: string };
};

export type ShowWithCount = Show & {
  bookedSeats?: number;
  occupancy?: number;
  _count?: { bookingSeats: number };
};
export type Dashboard = {
  totals: { revenue: number; bookings: number };
  revenueByDay: { date: string; revenue: number; bookings: number }[];
  revenueByMovie: { movieId: number; title: string; revenue: number; bookings: number }[];
  occupancy: (ShowWithCount & { bookedSeats: number; occupancy: number })[];
  upcoming: (ShowWithCount & { bookedSeats: number; occupancy: number })[];
};
