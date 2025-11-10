import { Navigate, Outlet } from 'react-router-dom';
import { useAdminStore } from '@/stores/admin-store';
export function ProtectedRoute() {
  const isAuthenticated = useAdminStore((state) => state.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }
  return <Outlet />;
}