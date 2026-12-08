import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, useParams } from 'react-router';
import { Toaster } from 'sonner';
import { ApiError } from '@/lib/api';
import { AuthProvider } from '@/lib/auth';
import { CartProvider } from '@/lib/cart';
import { useRealtime } from '@/lib/realtime';
import type { Role } from '@/lib/types';
import Landing from '@/pages/Landing';
import Login from '@/pages/auth/Login';
import { PageSpinner, RequireLogin } from '@/v1/common';

const Signup = lazy(() => import('@/pages/auth/Signup'));
const CafeHome = lazy(() => import('@/pages/cafe/CafeHome'));
const CafeMenu = lazy(() => import('@/pages/cafe/CafeMenu'));
const Cart = lazy(() => import('@/pages/cafe/Cart'));
const MyOrders = lazy(() => import('@/pages/cafe/MyOrders'));
const CafeProfile = lazy(() => import('@/pages/cafe/CafeProfile'));
const VendorBoard = lazy(() => import('@/pages/vendor/VendorBoard'));
const ManageMenu = lazy(() => import('@/pages/vendor/ManageMenu'));
const Faculty = lazy(() => import('@/pages/faculty/Faculty'));
const FacultyDetail = lazy(() => import('@/pages/faculty/FacultyDetail'));
const AdminGrid = lazy(() => import('@/pages/faculty/AdminGrid'));
const Placements = lazy(() => import('@/pages/placements/Placements'));
const LeaveForm = lazy(() => import('@/pages/leaves/LeaveForm'));
const LeaveAdmin = lazy(() => import('@/pages/leaves/LeaveAdmin'));
const StudentPortal = lazy(() => import('@/pages/complaints/StudentPortal'));
const ComplaintDesk = lazy(() => import('@/pages/complaints/ComplaintDesk'));
const Profile = lazy(() => import('@/pages/profile/Profile'));
const SemesterTools = lazy(() => import('@/pages/admin/SemesterTools'));
const CampusMap = lazy(() => import('@/pages/CampusMap'));

const queryClient: QueryClient = new QueryClient({
  // A 401 on any request means the session is gone (expired or logged out elsewhere): show the user as signed out.
  queryCache: new QueryCache({
    onError: (err, query) => {
      if (err instanceof ApiError && err.status === 401 && query.queryKey[0] !== 'me') queryClient.setQueryData(['me'], null);
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

const page = (el: ReactNode, roles?: Role[]) => (
  <RequireLogin roles={roles}>
    <Suspense fallback={<PageSpinner />}>{el}</Suspense>
  </RequireLogin>
);
const open = (el: ReactNode) => <Suspense fallback={<PageSpinner />}>{el}</Suspense>;
const diners: Role[] = ['student', 'faculty', 'admin', 'tpo'];

/** Old v2 links (/app/...) keep working. */
function LegacyRedirect() {
  const { '*': rest = '' } = useParams();
  const map: Record<string, string> = { '': '/', cafe: '/cafe/menu', orders: '/cafe/orders', vendor: '/vendor', 'vendor/menu': '/vendor/menu', leaves: '/leave', 'my-schedule': '/profile/schedule', 'admin/timetable': '/faculty/admin' };
  return <Navigate to={map[rest] ?? `/${rest}`} replace />;
}

const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  { path: '/login', element: <Login /> },
  { path: '/signup', element: open(<Signup />) },
  { path: '/cafe', element: page(<CafeHome />, diners) },
  { path: '/cafe/menu', element: page(<CafeMenu />, diners) },
  { path: '/cafe/cart', element: page(<Cart />, diners) },
  { path: '/cafe/orders', element: page(<MyOrders />, diners) },
  { path: '/cafe/profile', element: page(<CafeProfile />, diners) },
  { path: '/vendor', element: page(<VendorBoard />, ['cafe']) },
  { path: '/vendor/menu', element: page(<ManageMenu />, ['cafe']) },
  { path: '/faculty', element: open(<Faculty />) },
  { path: '/faculty/admin', element: page(<AdminGrid />, ['admin']) },
  { path: '/faculty/:id', element: open(<FacultyDetail />) },
  { path: '/placements', element: page(<Placements />) },
  { path: '/leave', element: page(<LeaveForm />, ['student']) },
  { path: '/leave/admin', element: page(<LeaveAdmin />, ['admin']) },
  { path: '/complaints', element: page(<StudentPortal />, ['student', 'faculty', 'tpo']) },
  { path: '/complaints/admin', element: page(<ComplaintDesk />, ['admin']) },
  { path: '/profile', element: page(<Profile />) },
  { path: '/profile/:tab', element: page(<Profile />) },
  { path: '/admin', element: page(<SemesterTools />, ['admin']) },
  { path: '/map', element: open(<CampusMap />) },
  { path: '/app/*', element: <LegacyRedirect /> },
  { path: '*', element: <Navigate to="/" replace /> },
]);

function Realtime() {
  useRealtime();
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <Realtime />
          <RouterProvider router={router} />
          <Toaster position="top-right" richColors closeButton theme="light" />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
