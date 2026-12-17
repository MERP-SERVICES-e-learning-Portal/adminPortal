import { lazy, Suspense } from 'react';
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import AdminShell from '@/layouts/AdminShell';
import { ErrorBoundary, PageSkeleton } from '@/components/ui';
import { RequireAdmin, RequirePermission } from '@/pages/auth/RequireAdmin';
import { ForgotPassword, Login, Register } from '@/pages/auth/AuthPages';
import NotFound from '@/pages/auth/NotFound';

const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const CoursesPage = lazy(() => import('@/pages/BackendCoursesPage'));
const StudentsPage = lazy(() => import('@/pages/StudentsPage'));
const VerificationsPage = lazy(() => import('@/pages/VerificationsPage'));
const AssignmentsPage = lazy(() => import('@/pages/AssignmentsPage'));
const CertificatesPage = lazy(() => import('@/pages/CertificatesPage'));
const CommercePage = lazy(() => import('@/pages/CommercePage'));
const EmailMarketingPage = lazy(() => import('@/pages/EmailMarketingPage'));
const EngagementPage = lazy(() => import('@/pages/EngagementPage'));
const MailDeliveryPage = lazy(() => import('@/pages/MailDeliveryPage'));
const FormsBuilderPage = lazy(() => import('@/pages/FormsBuilderPage'));
const PublicFormPage = lazy(() => import('@/pages/PublicFormPage'));
const StorageVaultPage = lazy(() => import('@/pages/StorageVaultPage'));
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
      { path: '/f/:slug', element: withSuspense(<PublicFormPage />) },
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
          {
            path: 'students',
            element: <RequirePermission permission="students:read">{withSuspense(<StudentsPage />)}</RequirePermission>,
          },
          {
            path: 'verifications',
            element: <RequirePermission permission="kyc:review">{withSuspense(<VerificationsPage />)}</RequirePermission>,
          },
          { path: 'assignments', element: withSuspense(<AssignmentsPage />) },
          {
            path: 'certificates',
            element: <RequirePermission permission="certificates:read">{withSuspense(<CertificatesPage />)}</RequirePermission>,
          },
          {
            path: 'commerce',
            element: <RequirePermission permission="commerce:read">{withSuspense(<CommercePage />)}</RequirePermission>,
          },
          { path: 'engagement', element: withSuspense(<EngagementPage />) },
          {
            path: 'email-marketing',
            element: <RequirePermission permission="marketing:manage">{withSuspense(<EmailMarketingPage />)}</RequirePermission>,
          },
          {
            path: 'mail-delivery',
            element: <RequirePermission permission="mail:ops">{withSuspense(<MailDeliveryPage />)}</RequirePermission>,
          },
          {
            path: 'event-forms',
            element: <RequirePermission permission="forms:manage">{withSuspense(<FormsBuilderPage fixedType="EVENT" />)}</RequirePermission>,
          },
          {
            path: 'onboarding-forms',
            element: <RequirePermission permission="forms:manage">{withSuspense(<FormsBuilderPage fixedType="ONBOARDING" />)}</RequirePermission>,
          },
          {
            path: 'forms',
            element: <RequirePermission permission="forms:manage">{withSuspense(<FormsBuilderPage />)}</RequirePermission>,
          },
          {
            path: 'storage',
            element: <RequirePermission permission="storage:manage">{withSuspense(<StorageVaultPage />)}</RequirePermission>,
          },
          {
            path: 'approvals',
            element: <RequirePermission permission="approvals:decide">{withSuspense(<ApprovalsPage />)}</RequirePermission>,
          },
          { path: 'automation', element: withSuspense(<AutomationPage />) },
          {
            path: 'platform',
            element: <RequirePermission permission="platform:ops">{withSuspense(<PlatformOpsPage />)}</RequirePermission>,
          },
          {
            path: 'audit',
            element: <RequirePermission permission="audit:read">{withSuspense(<AuditPage />)}</RequirePermission>,
          },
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
