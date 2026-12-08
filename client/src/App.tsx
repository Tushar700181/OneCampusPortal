import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Link, Navigate, RouterProvider, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Loading } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { AuthProvider, useAuth } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { useTheme } from '@/lib/theme';
import type { Role } from '@/lib/types';
import Landing from '@/pages/Landing';
import Login from '@/pages/auth/Login';

const Signup = lazy(() => import('@/pages/auth/Signup'));
const Home = lazy(() => import('@/pages/Home'));
const Cafes = lazy(() => import('@/pages/cafe/Cafes'));
const Menu = lazy(() => import('@/pages/cafe/Menu'));
const Orders = lazy(() => import('@/pages/cafe/Orders'));
const Board = lazy(() => import('@/pages/vendor/Board'));
const MenuManager = lazy(() => import('@/pages/vendor/MenuManager'));
const Directory = lazy(() => import('@/pages/faculty/Directory'));
const FacultyProfile = lazy(() => import('@/pages/faculty/Profile'));
const MySchedule = lazy(() => import('@/pages/faculty/MySchedule'));
const Complaints = lazy(() => import('@/pages/complaints/Complaints'));
const Leaves = lazy(() => import('@/pages/leaves/Leaves'));
const Placements = lazy(() => import('@/pages/placements/Placements'));
const Admin = lazy(() => import('@/pages/admin/Admin'));
const TimetableEditor = lazy(() => import('@/pages/admin/TimetableEditor'));
const CampusMap = lazy(() => import('@/pages/CampusMap'));
const Profile = lazy(() => import('@/pages/Profile'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading label="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return (
    <CartProvider>
      <AppShell />
    </CartProvider>
  );
}

function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  return user ? <Navigate to="/app" replace /> : <>{children}</>;
}

function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="text-6xl font-semibold text-brand-600">404</p>
      <p className="text-slate-500">That page doesn’t exist.</p>
      <Link to="/app">
        <Button>Go home</Button>
      </Link>
    </div>
  );
}

const lazyPage = (el: ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;
const everyoneButVendor: Role[] = ['student', 'faculty', 'admin', 'tpo'];

const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  {
    path: '/login',
    element: (
      <GuestOnly>
        <Login />
      </GuestOnly>
    ),
  },
  { path: '/signup', element: <GuestOnly>{lazyPage(<Signup />)}</GuestOnly> },
  {
    path: '/app',
    element: <RequireAuth />,
    children: [
      { index: true, element: lazyPage(<Home />) },
      { path: 'cafe', element: <RoleGate roles={everyoneButVendor}>{lazyPage(<Cafes />)}</RoleGate> },
      { path: 'cafe/:cafeName', element: <RoleGate roles={everyoneButVendor}>{lazyPage(<Menu />)}</RoleGate> },
      { path: 'orders', element: <RoleGate roles={everyoneButVendor}>{lazyPage(<Orders />)}</RoleGate> },
      { path: 'vendor', element: <RoleGate roles={['cafe']}>{lazyPage(<Board />)}</RoleGate> },
      { path: 'vendor/menu', element: <RoleGate roles={['cafe']}>{lazyPage(<MenuManager />)}</RoleGate> },
      { path: 'faculty', element: lazyPage(<Directory />) },
      { path: 'faculty/:id', element: lazyPage(<FacultyProfile />) },
      { path: 'my-schedule', element: <RoleGate roles={['faculty']}>{lazyPage(<MySchedule />)}</RoleGate> },
      { path: 'complaints', element: <RoleGate roles={['student', 'faculty', 'admin']}>{lazyPage(<Complaints />)}</RoleGate> },
      { path: 'leaves', element: <RoleGate roles={['student', 'admin']}>{lazyPage(<Leaves />)}</RoleGate> },
      { path: 'placements', element: lazyPage(<Placements />) },
      { path: 'admin', element: <RoleGate roles={['admin']}>{lazyPage(<Admin />)}</RoleGate> },
      { path: 'admin/timetable', element: <RoleGate roles={['admin']}>{lazyPage(<TimetableEditor />)}</RoleGate> },
      { path: 'map', element: lazyPage(<CampusMap />) },
      { path: 'profile', element: lazyPage(<Profile />) },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

function Root() {
  const { theme } = useTheme();
  return (
    <>
      <RouterProvider router={router} />
      <Toaster position="top-right" richColors closeButton theme={theme} />
    </>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </QueryClientProvider>
  );
}

