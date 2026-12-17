import { lazy, Suspense } from 'react';
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import AdminShell from '@/layouts/AdminShell';
import { ErrorBoundary, PageSkeleton } from '@/components/ui';
import { RequireAdmin } from '@/pages/auth/RequireAdmin';
import { ForgotPassword, Login, Register } from '@/pages/auth/AuthPages';
import NotFound from '@/pages/auth/NotFound';

const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const CoursesPage = lazy(() => import('@/pages/BackendCoursesPage'));
const StudentsPage = lazy(() => import('@/pages/StudentsPage'));
const VerificationsPage = lazy(() => import('@/pages/VerificationsPage'));
const AssignmentsPage = lazy(() => import('@/pages/AssignmentsPage'));
const CertificatesPage = lazy(() => import('@/pages/CertificatesPage'));
const CommercePage = lazy(() => import('@/pages/CommercePage'));
const EngagementPage = lazy(() => import('@/pages/EngagementPage'));
const ApprovalsPage = lazy(() => import('@/pages/ApprovalsPage'));
const AutomationPage = lazy(() => import('@/pages/AutomationPage'));
const PlatformOpsPage = lazy(() => import('@/pages/PlatformOpsPage'));
const AuditPage = lazy(() => import('@/pages/AuditPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));

function withSuspense(node: JSX.Element) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageSkeleton />}>{node}</Suspense>
    </ErrorBoundary>
  );
}

function Root() {
  return (
    <ErrorBoundary fallbackTitle="Application error">
      <ScrollRestoration />
      <Outlet />
    </ErrorBoundary>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      {
        path: '/',
        element: (
          <RequireAdmin>
            <AdminShell />
          </RequireAdmin>
        ),
        children: [
          { index: true, element: withSuspense(<DashboardPage />) },
          { path: 'courses', element: withSuspense(<CoursesPage />) },
          { path: 'students', element: withSuspense(<StudentsPage />) },
          { path: 'verifications', element: withSuspense(<VerificationsPage />) },
          { path: 'assignments', element: withSuspense(<AssignmentsPage />) },
          { path: 'certificates', element: withSuspense(<CertificatesPage />) },
          { path: 'commerce', element: withSuspense(<CommercePage />) },
          { path: 'engagement', element: withSuspense(<EngagementPage />) },
          { path: 'approvals', element: withSuspense(<ApprovalsPage />) },
          { path: 'automation', element: withSuspense(<AutomationPage />) },
          { path: 'platform', element: withSuspense(<PlatformOpsPage />) },
          { path: 'audit', element: withSuspense(<AuditPage />) },
          { path: 'profile', element: withSuspense(<ProfilePage />) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
