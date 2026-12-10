import { NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';

const link = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-bold ${isActive ? 'bg-white/15 text-white' : 'text-white/75 hover:text-white'}`;

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-velvet-deep text-white">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-2 px-4 py-3">
          <NavLink to="/" className="mr-4 font-display text-2xl font-extrabold tracking-tight">
            Marquee
          </NavLink>
          <NavLink to="/" end className={link}>
            Movies
          </NavLink>
          {user && (
            <NavLink to="/bookings" className={link}>
              My tickets
            </NavLink>
          )}
          {(user?.role === 'STAFF' || user?.role === 'ADMIN') && (
            <NavLink to="/staff" className={link}>
              Door check
            </NavLink>
          )}
          {user?.role === 'ADMIN' && (
            <>
              <NavLink to="/admin" end className={link}>
                Dashboard
              </NavLink>
              <NavLink to="/admin/movies" className={link}>
                Manage movies
              </NavLink>
              <NavLink to="/admin/theatres" className={link}>
                Theatres
              </NavLink>
              <NavLink to="/admin/shows" className={link}>
                Shows
              </NavLink>
            </>
          )}
          <span className="ml-auto flex items-center gap-3 text-sm">
            {user ? (
              <>
                <span className="text-white/75">{user.name}</span>
                <button
                  className="rounded-md border border-white/30 px-3 py-1.5 font-bold hover:bg-white/10"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <NavLink to="/login" className="rounded-md bg-brass px-3 py-1.5 font-bold text-ink">
                Sign in
              </NavLink>
            )}
          </span>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
