import { NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

/** Page frame for logged-in users. Sends guests to /login. */
export function ProtectedLayout() {
  const { user, checking, logout } = useAuth();
  const location = useLocation();

  if (checking) return <Spinner label="Checking your session..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="app">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-dot" aria-hidden="true" /> OpsPulse
        </NavLink>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/incidents" end>
            Incidents
          </NavLink>
          <NavLink to="/incidents/new" className="btn btn-primary btn-small">
            + Report incident
          </NavLink>
        </nav>
        <div className="user-box">
          <span title={user.email}>
            {user.name}
            {user.role === 'admin' && <em className="role">admin</em>}
          </span>
          <button type="button" className="btn btn-ghost btn-small" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}

/** Frame for login/register. Logged-in users go straight to the app. */
export function GuestLayout() {
  const { user, checking } = useAuth();
  if (checking) return <Spinner label="Checking your session..." />;
  if (user) return <Navigate to="/" replace />;
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="brand brand-large">
          <span className="brand-dot" aria-hidden="true" /> OpsPulse
        </div>
        <p className="muted">Track, own and resolve production incidents as a team.</p>
        <Outlet />
      </div>
    </main>
  );
}
