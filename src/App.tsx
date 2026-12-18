import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import AdminShell from '@/layouts/AdminShell';
import { ErrorBoundary, PageSkeleton } from '@/components/ui';
import { RequireAdmin, RequirePermission } from '@/pages/auth/RequireAdmin';
import { ForgotPassword, Login, Register } from '@/pages/auth/AuthPages';
import NotFound from '@/pages/auth/NotFound';

const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const WebStudioPage = lazy(() => import('@/pages/WebStudioPage'));
const LeadsInboxPage = lazy(() => import('@/pages/LeadsInboxPage'));
const CoursesPage = lazy(() => import('@/pages/BackendCoursesPage'));
const CourseAnalyticsPage = lazy(() => import('@/pages/CourseAnalyticsPage'));
const StudentsPage = lazy(() => import('@/pages/StudentsPage'));
const VerificationsPage = lazy(() => import('@/pages/VerificationsPage'));
const AssignmentsPage = lazy(() => import('@/pages/AssignmentsPage'));
const AiGradingPage = lazy(() => import('@/pages/AiGradingPage'));
const CertificatesPage = lazy(() => import('@/pages/CertificatesPage'));
const FinanceTrackerPage = lazy(() => import('@/pages/FinanceTrackerPage'));
const CouponsPage = lazy(() => import('@/pages/CouponsPage'));
const EmailMarketingPage = lazy(() => import('@/pages/EmailMarketingPage'));
const EngagementPage = lazy(() => import('@/pages/EngagementPage'));
const MailDeliveryPage = lazy(() => import('@/pages/MailDeliveryPage'));
const FormsBuilderPage = lazy(() => import('@/pages/FormsBuilderPage'));
const SurveysPage = lazy(() => import('@/pages/SurveysPage'));
const OnboardingPage = lazy(() => import('@/pages/OnboardingPage'));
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
          {
            path: 'web-studio',
            element: <RequirePermission permission="courses:write">{withSuspense(<WebStudioPage />)}</RequirePermission>,
          },
          {
            path: 'inbox',
            element: <RequirePermission permission="marketing:manage">{withSuspense(<LeadsInboxPage />)}</RequirePermission>,
          },
          { path: 'courses', element: withSuspense(<CoursesPage />) },
          {
            path: 'students',
            element: <RequirePermission permission="students:read">{withSuspense(<StudentsPage />)}</RequirePermission>,
          },
          {
            path: 'verifications',
            element: <RequirePermission permission="kyc:review">{withSuspense(<VerificationsPage />)}</RequirePermission>,
          },
          {
            path: 'assignments',
            element: <RequirePermission permission="assessments:manage">{withSuspense(<AssignmentsPage mode="assessments" />)}</RequirePermission>,
          },
          {
            path: 'ai-grading',
            element: <RequirePermission permission="assessments:manage">{withSuspense(<AiGradingPage />)}</RequirePermission>,
          },
          {
            path: 'certificates',
            element: <RequirePermission permission="certificates:read">{withSuspense(<CertificatesPage />)}</RequirePermission>,
          },
          {
            path: 'finance',
            element: <RequirePermission permission="commerce:read">{withSuspense(<FinanceTrackerPage />)}</RequirePermission>,
          },
          {
            path: 'coupons',
            element: <RequirePermission permission="commerce:read">{withSuspense(<CouponsPage />)}</RequirePermission>,
          },
          {
            path: 'commerce',
            element: <Navigate to="/finance" replace />,
          },
          { path: 'engagement', element: withSuspense(<EngagementPage />) },
          { path: 'analytics', element: withSuspense(<CourseAnalyticsPage />) },
          {
            path: 'email-marketing',
            element: <RequirePermission permission="marketing:manage">{withSuspense(<EmailMarketingPage />)}</RequirePermission>,
          },
          {
            path: 'mail-delivery',
            element: <RequirePermission permission="mail:ops">{withSuspense(<MailDeliveryPage />)}</RequirePermission>,
          },
          {
            path: 'onboarding',
            element: <RequirePermission permission="onboarding:manage">{withSuspense(<OnboardingPage />)}</RequirePermission>,
          },
          {
            path: 'forms',
            element: <RequirePermission permission="forms:manage">{withSuspense(<FormsBuilderPage mode="EVENT" />)}</RequirePermission>,
          },
          {
            path: 'surveys',
            element: <RequirePermission permission="forms:manage">{withSuspense(<SurveysPage />)}</RequirePermission>,
          },
          {
            path: 'storage',
            element: <RequirePermission permission="storage:manage">{withSuspense(<StorageVaultPage />)}</RequirePermission>,
          },
          {
            path: 'approvals',
            element: <RequirePermission permission="approvals:decide">{withSuspense(<ApprovalsPage />)}</RequirePermission>,
          },
          { path: 'automation', element: withSuspense(<AutomationPage mode="rules" />) },
          {
            path: 'dlq',
            element: <RequirePermission permission="automation:manage">{withSuspense(<AutomationPage mode="dlq" />)}</RequirePermission>,
          },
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
