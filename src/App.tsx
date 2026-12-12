import { lazy, Suspense } from 'react';
import { createBrowserRouter, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import AdminShell from '@/layouts/AdminShell';
import { ErrorBoundary, PageSkeleton } from '@/components/ui';
import { RequireAdmin } from '@/pages/auth/RequireAdmin';
import { ForgotPassword, Login, ResetPassword } from '@/pages/auth/AuthPages';
import NotFound from '@/pages/auth/NotFound';

const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const CoursesPage = lazy(() => import('@/pages/BackendCoursesPage'));
const CourseEditor = lazy(() => import('@/pages/CoursesPage').then((m) => ({ default: m.CourseEditor })));
const VerificationsPage = lazy(() => import('@/pages/VerificationsPage'));
const ApprovalsPage = lazy(() => import('@/pages/ApprovalsPage'));
const AutomationPage = lazy(() => import('@/pages/AutomationPage'));
const StudentsPage = lazy(() => import('@/pages/StudentsPage'));
const StudentDetailPage = lazy(() => import('@/pages/StudentsPage').then((m) => ({ default: m.AdminStudentDetail })));
const AssignmentsPage = lazy(() => import('@/pages/AssignmentsPage'));
const ReviewPage = lazy(() => import('@/pages/AssignmentsPage').then((m) => ({ default: m.AdminReview })));
const LiveClassesPage = lazy(() => import('@/pages/LiveClassesPage'));
const CertificatesPage = lazy(() => import('@/pages/CertificatesPage'));
const PaymentsPage = lazy(() => import('@/pages/PaymentsPage'));
const ReportsPage = lazy(() => import('@/pages/ReportsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const AuditPage = lazy(() => import('@/pages/AuditPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const CompaniesPage = lazy(() => import('@/pages/CompaniesPage'));
const EmailPortalPage = lazy(() => import('@/pages/EmailPortalPage'));
const OnboardingFormPage = lazy(() => import('@/pages/OnboardingFormPage'));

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
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/onboard', element: withSuspense(<OnboardingFormPage />) },
      { path: '/onboard/:token', element: withSuspense(<OnboardingFormPage />) },
      {
        path: '/',
        element: <RequireAdmin><AdminShell /></RequireAdmin>,
        children: [
          { index: true, element: withSuspense(<DashboardPage />) },
          { path: 'courses', element: withSuspense(<CoursesPage />) },
          { path: 'courses/new', element: withSuspense(<CourseEditor key="new" />) },
          { path: 'courses/:courseId', element: withSuspense(<CourseEditor />) },
          { path: 'verifications', element: withSuspense(<VerificationsPage />) },
          { path: 'approvals', element: withSuspense(<ApprovalsPage />) },
          { path: 'automation', element: withSuspense(<AutomationPage />) },
          { path: 'students', element: withSuspense(<StudentsPage />) },
          { path: 'students/:studentId', element: withSuspense(<StudentDetailPage />) },
          { path: 'assignments', element: withSuspense(<AssignmentsPage />) },
          { path: 'assignments/:submissionId', element: withSuspense(<ReviewPage />) },
          { path: 'live-classes', element: withSuspense(<LiveClassesPage />) },
          { path: 'certificates', element: withSuspense(<CertificatesPage />) },
          { path: 'payments', element: withSuspense(<PaymentsPage />) },
          { path: 'reports', element: withSuspense(<ReportsPage />) },
          { path: 'companies', element: withSuspense(<CompaniesPage />) },
          { path: 'email-portal', element: withSuspense(<EmailPortalPage />) },
          { path: 'settings', element: withSuspense(<SettingsPage />) },
          { path: 'profile', element: withSuspense(<ProfilePage />) },
          { path: 'audit', element: withSuspense(<AuditPage />) },
          { path: 'notifications', element: withSuspense(<NotificationsPage />) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
