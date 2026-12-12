import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AppContext.jsx';
import { PageLoader } from './ui.jsx';

export function RequireUser({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  return children;
}

export function RequireAdmin({ children }) {
  const { admin, ready } = useAuth();
  if (!ready) return <PageLoader />;
  if (!admin) return <Navigate to="/admin/login" replace />;
  return children;
}

export function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <PageLoader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}
