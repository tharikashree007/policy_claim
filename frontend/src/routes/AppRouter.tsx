import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { MainLayout } from '@/layouts/MainLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { GuestRoute } from './GuestRoute';

// ── Public ────────────────────────────────────────────────────────────────────
const LandingPage    = lazy(() => import('@/pages/LandingPage'));
const NotFoundPage   = lazy(() => import('@/pages/NotFoundPage'));

// ── Auth ──────────────────────────────────────────────────────────────────────
const LoginPage      = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage   = lazy(() => import('@/pages/auth/RegisterPage'));

// ── App ───────────────────────────────────────────────────────────────────────
const DashboardPage        = lazy(() => import('@/pages/DashboardPage'));
const PoliciesPage         = lazy(() => import('@/pages/PoliciesPage'));
const PolicyWorkspacePage  = lazy(() => import('@/pages/PolicyWorkspacePage'));
const ClaimsPage           = lazy(() => import('@/pages/ClaimsPage'));
const ClaimDetailPage      = lazy(() => import('@/pages/ClaimDetailPage'));
const AccidentReportPage   = lazy(() => import('@/pages/AccidentReportPage'));
const LegalPage            = lazy(() => import('@/pages/LegalPage'));
const RemindersPage        = lazy(() => import('@/pages/RemindersPage'));
const ChatPage             = lazy(() => import('@/pages/ChatPage'));
const AnalyticsPage        = lazy(() => import('@/pages/AnalyticsPage'));
const SettingsPage         = lazy(() => import('@/pages/SettingsPage'));
const UploadPage           = lazy(() => import('@/pages/UploadPage'));
const HelpPage             = lazy(() => import('@/pages/HelpPage'));
const DocumentsPage        = lazy(() => import('@/pages/DocumentsPage'));

function PageLoader() {
  return (
    <div className="flex flex-1 items-center justify-center min-h-[50vh]">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
    </div>
  );
}

function w(el: React.ReactNode) {
  return <Suspense fallback={<PageLoader />}>{el}</Suspense>;
}

const router = createBrowserRouter([
  // ── Landing
  {
    path: '/',
    element: <MainLayout withSidebar={false} withNav={false} withFooter={false} />,
    children: [{ index: true, element: w(<LandingPage />) }],
  },

  // ── Auth
  {
    element: <AuthLayout />,
    children: [
      {
        element: <GuestRoute />,
        children: [
          { path: '/auth/login',    element: w(<LoginPage />) },
          { path: '/auth/register', element: w(<RegisterPage />) },
        ],
      },
    ],
  },

  // ── Authenticated app
  {
    element: <MainLayout withSidebar />,
    children: [
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/dashboard',                   element: w(<DashboardPage />) },
          { path: '/policies',                     element: w(<PoliciesPage />) },
          { path: '/policies/upload',              element: w(<UploadPage />) },
          { path: '/policies/:policyId',           element: w(<PolicyWorkspacePage />) },
          { path: '/policies/:policyId/:tab',      element: w(<PolicyWorkspacePage />) },
          { path: '/claims',                       element: w(<ClaimsPage />) },
          { path: '/claims/new',                   element: w(<AccidentReportPage />) },
          { path: '/claims/:claimId',              element: w(<ClaimDetailPage />) },
          { path: '/claims/:claimId/accident',     element: w(<AccidentReportPage />) },
          { path: '/legal',                        element: w(<LegalPage />) },
          { path: '/reminders',                    element: w(<RemindersPage />) },
          { path: '/chat',                         element: w(<ChatPage />) },
          { path: '/chat/:sessionId',              element: w(<ChatPage />) },
          { path: '/analytics',                    element: w(<AnalyticsPage />) },
          { path: '/settings',                     element: w(<SettingsPage />) },
          { path: '/settings/:tab',                element: w(<SettingsPage />) },
          { path: '/help',                         element: w(<HelpPage />) },
          { path: '/documents',                    element: w(<DocumentsPage />) },
        ],
      },
    ],
  },

  { path: '*', element: w(<NotFoundPage />) },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
