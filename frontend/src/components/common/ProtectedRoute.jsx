import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Spinner from './Spinner.jsx';

/**
 * Layout route guard. `requireAdmin` additionally checks the role.
 * The server enforces all of this independently — this only avoids
 * showing a page that would fail anyway.
 */
export default function ProtectedRoute({ requireAdmin = false }) {
  const { isAuthenticated, isAdmin, initialising } = useAuth();
  const location = useLocation();

  if (initialising) return <Spinner full label="Checking your session" />;

  if (!isAuthenticated) {
    // `state.from` lets the login page send them back where they were.
    // `replace` keeps /login out of the history stack.
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireAdmin && !isAdmin) return <Navigate to="/" replace />;

  return <Outlet />;
}