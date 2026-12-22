import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

export default function ProtectedRoute({ children, role }) {
  const { user, profile, loading } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-muted">Loading your workspace…</div>;
  if (!user || !profile) return <Navigate to="/sign-in" replace />;
  if (role && profile.role !== role && profile.role !== 'super_admin') return <Navigate to={`/business/${profile.businessId}`} replace />;
  return children;
}
