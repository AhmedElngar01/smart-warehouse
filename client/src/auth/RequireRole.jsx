import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

export function RequireRole({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (Number(user.must_change_password) === 1) return <Navigate to="/change-password" replace />;
  if (!roles.includes(user.role)) return <Navigate to={`/${user.role}`} replace />;
  return children;
}
