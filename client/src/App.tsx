import { createBrowserRouter, RouterProvider } from 'react-router';
import { Layout } from './components/Layout';
import { RequireRole } from './components/RequireRole';
import { LoginPage, RegisterPage } from './pages/Auth';
import { HomePage } from './pages/Home';
import { MovieDetailPage } from './pages/MovieDetail';
import { SeatSelectPage } from './pages/SeatSelect';
import { TicketPage } from './pages/Ticket';
import { MyBookingsPage } from './pages/MyBookings';
import { StaffPage } from './pages/Staff';
import { DashboardPage } from './pages/admin/Dashboard';
import { AdminMoviesPage } from './pages/admin/Movies';
import { AdminTheatresPage } from './pages/admin/Theatres';
import { AdminShowsPage } from './pages/admin/Shows';

const admin = (el: React.ReactNode) => <RequireRole roles={['ADMIN']}>{el}</RequireRole>;

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/movies/:id', element: <MovieDetailPage /> },
      {
        path: '/shows/:id',
        element: (
          <RequireRole>
            <SeatSelectPage />
          </RequireRole>
        ),
      },
      {
        path: '/tickets/:id',
        element: (
          <RequireRole>
            <TicketPage />
          </RequireRole>
        ),
      },
      {
        path: '/bookings',
        element: (
          <RequireRole>
            <MyBookingsPage />
          </RequireRole>
        ),
      },
      {
        path: '/staff',
        element: (
          <RequireRole roles={['STAFF', 'ADMIN']}>
            <StaffPage />
          </RequireRole>
        ),
      },
      { path: '/admin', element: admin(<DashboardPage />) },
      { path: '/admin/movies', element: admin(<AdminMoviesPage />) },
      { path: '/admin/theatres', element: admin(<AdminTheatresPage />) },
      { path: '/admin/shows', element: admin(<AdminShowsPage />) },
      { path: '*', element: <p className="text-lg">Page not found.</p> },
    ],
  },
]);

export const App = () => <RouterProvider router={router} />;
