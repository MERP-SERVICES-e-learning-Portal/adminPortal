import { lazy, Suspense } from 'react';
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import AdminShell from '@/layouts/AdminShell';
import { ErrorBoundary, PageSkeleton } from '@/components/ui';
import { RequireAdmin, RequirePermission } from '@/pages/auth/RequireAdmin';
import type { Permission } from '@/lib/rbac';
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

function withSuspense(node: JSX.Element, permission?: Permission) {
  const guarded = permission ? <RequirePermission permission={permission}>{node}</RequirePermission> : node;
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageSkeleton />}>{guarded}</Suspense>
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
          { path: 'courses', element: withSuspense(<CoursesPage />, 'courses:read') },
          { path: 'students', element: withSuspense(<StudentsPage />, 'students:read') },
          { path: 'verifications', element: withSuspense(<VerificationsPage />, 'kyc:review') },
          { path: 'assignments', element: withSuspense(<AssignmentsPage />, 'assessments:manage') },
          { path: 'certificates', element: withSuspense(<CertificatesPage />, 'certificates:read') },
          { path: 'commerce', element: withSuspense(<CommercePage />, 'commerce:read') },
          { path: 'engagement', element: withSuspense(<EngagementPage />, 'engagement:manage') },
          { path: 'approvals', element: withSuspense(<ApprovalsPage />, 'approvals:decide') },
          { path: 'automation', element: withSuspense(<AutomationPage />, 'automation:manage') },
          { path: 'platform', element: withSuspense(<PlatformOpsPage />, 'platform:ops') },
          { path: 'audit', element: withSuspense(<AuditPage />, 'audit:read') },
          { path: 'profile', element: withSuspense(<ProfilePage />, 'profile:manage') },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
