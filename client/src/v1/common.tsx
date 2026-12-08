import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import type { Role, User } from '@/lib/types';

/** "December 8, 2026", the date line every Campuseats page shows. */
export const longDate = () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** Where each landing link goes for this user, matching v1's role redirects. */
export function linksFor(user: User | null) {
  return {
    cafe: user?.role === 'cafe' ? '/vendor' : '/cafe',
    faculty: '/faculty',
    placement: '/placements',
    leave: user?.role === 'admin' ? '/leave/admin' : '/leave',
    complaints: user?.role === 'admin' ? '/complaints/admin' : '/complaints',
    maps: '/map',
    profile: user?.role === 'cafe' ? '/vendor' : '/profile',
  };
}

export function useLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return async () => {
    await logout().catch(() => undefined);
    navigate('/', { replace: true });
  };
}

/** v1 sent signed-out visitors to the login page with a "Please login" toast. */
export function RequireLogin({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const allowed = !!user && (!roles || roles.includes(user.role));
  useEffect(() => {
    if (!loading && !user) toast('Please login to continue', { icon: <i className="fa-solid fa-lock" /> });
  }, [loading, user]);
  if (loading) return <PageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!allowed) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function PageSpinner({ color = '#c8882a' }: { color?: string }) {
  return (
    <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}>
      <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '2rem', color }} />
    </div>
  );
}

export function V1Page({ scope, children }: { scope: string; children: ReactNode }) {
  return <div className={scope}>{children}</div>;
}
