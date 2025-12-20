import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAdminStore } from '@/stores/admin-store';
import { Skeleton } from '@/components/ui/skeleton';

export function ProtectedRoute() {
  const isAuthenticated = useAdminStore((state) => state.isAuthenticated);
  const isCheckingAuth = useAdminStore((state) => state.isCheckingAuth);
  const checkAuth = useAdminStore((state) => state.checkAuth);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Show loading while checking auth status
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="space-y-4 w-full max-w-md p-8">
          <Skeleton className="h-8 w-3/4 mx-auto" />
          <Skeleton className="h-4 w-1/2 mx-auto" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return <Outlet />;
}