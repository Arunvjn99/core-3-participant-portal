import { useElectionsStore } from '@/features/plan/electionsStore'
/* eslint-disable react-refresh/only-export-components -- route module: lazy page chunks + router factory */
import { lazy, Suspense, useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { ENV, ROUTES, dashboardPath } from '@/lib/constants'
import {
  PrivacyPolicyPage,
  TermsOfServicePage,
} from '@/features/legal/pages/LegalStaticPage'
import { useEnrollmentDraftStore } from '@/core/store/enrollmentDraftStore'
import PreEnrollmentDashboard from '@/features/dashboard/pages/PreEnrollmentDashboard'
import PostEnrollmentDashboard from '@/features/dashboard/pages/PostEnrollmentDashboard'
import { RootLayout, RootErrorBoundary } from './layouts/RootLayout'
import { AuthLayout } from './layouts/AuthLayout'
import { AppShell } from './layouts/AppShell'
import { ValidatedVersionRoute } from './guards/ValidatedVersionRoute'
import { ProtectedRoute } from '../core/auth/ProtectedRoute'
import { useAuth } from '../core/hooks/useAuth'
import { EnrollmentShell } from '../features/enrollment/components/EnrollmentShell'
import EnrollmentManagement from '../features/enrollment/pages/EnrollmentManagement'
import PlanDetail from '../features/enrollment/pages/PlanDetail'
import { supabase } from '../core/supabase'

// Auth pages — new two-panel design
import LoginPage from '../features/auth/pages/LoginPage'
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage'

// Enrollment pages
import PlanSelection from '../features/enrollment/pages/PlanSelection'
import Contribution from '../features/enrollment/pages/Contribution'
import ContributionSource from '../features/enrollment/pages/ContributionSource'
import AutoIncrease from '../features/enrollment/pages/AutoIncrease'
import AutoIncreaseSetup from '../features/enrollment/pages/AutoIncreaseSetup'
import InvestmentStrategy from '../features/enrollment/pages/InvestmentStrategy'
import RetirementReadiness from '../features/enrollment/pages/RetirementReadiness'
import ReviewEnrollment from '../features/enrollment/pages/ReviewEnrollment'
import EnrollmentSuccess from '../features/enrollment/pages/EnrollmentSuccess'

// Transaction pages
import TransactionCenter from '../pages/transactions/TransactionCenter'
import RequestDetail from '../features/transactions/tx/center/RequestDetail'
import CoreEnrollment from '../features/enrollment/flow/core/CoreEnrollment'
import { loanRoutes } from '../features/transactions/tx/loan/routes'
import { withdrawalRoutes } from '../features/transactions/tx/withdrawal/routes'
import { transferRoutes } from '../features/transactions/tx/transfer/routes'
import { rebalanceRoutes } from '../features/transactions/tx/rebalance/routes'
import { rolloverRoutes } from '../features/transactions/tx/rollover/routes'

// Legacy versioned auth pages
const Login = lazy(() => import('../features/auth/pages/Login').then((m) => ({ default: m.Login })))
const VerifyOTP = lazy(() => import('../features/auth/pages/VerifyOTP').then((m) => ({ default: m.VerifyOTP })))
const ForgotPassword = lazy(() => import('../features/auth/pages/ForgotPassword').then((m) => ({ default: m.ForgotPassword })))
const ResetPassword = lazy(() => import('../features/auth/pages/ResetPassword').then((m) => ({ default: m.ResetPassword })))

// Lazy app pages
const AdvisorPage = lazy(() => import('../features/advisors/collab/AdvisorPage'))
const AnnuityOptionsPage = lazy(() => import('../features/plan/AnnuityOptionsPage'))
const ServiceRequestsPage = lazy(() => import('../features/support/ServiceRequestsPage'))
const LoansWithdrawalsPage = lazy(() => import('../pages/loans/LoansWithdrawalsPage'))
const AccountSummaryPage = lazy(() => import('../features/portfolio/AccountSummaryPage'))
const RetirementGoalPage = lazy(() => import('../features/retirement/RetirementGoalPage'))
const EnrichPage = lazy(() => import('../features/learning/EnrichPage'))
const DocumentsPage = lazy(() => import('../features/documents/DocumentsPage'))
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage'))
const FeeReportPage = lazy(() => import('../features/fees/FeeReportPage'))
const OutsideAssetsPage = lazy(() => import('../features/outside-assets/OutsideAssetsPage'))
const HelpCenterPage = lazy(() => import('../features/help/HelpCenterPage'))
const InvestmentsPage = lazy(() => import('../features/investments/pages/InvestmentsPage'))
const ProfilePage = lazy(() => import('../features/profile/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })))

// ─── Spinner fallback ────────────────────────────────────────────────────────

function PageFallback() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      <span className="text-sm text-text-muted">{t('common.loading')}</span>
    </div>
  )
}

const withSuspense = (Component: React.ComponentType) => (
  <Suspense fallback={<PageFallback />}>
    <Component />
  </Suspense>
)

// ─── Auth Guard ──────────────────────────────────────────────────────────────

function AuthGuard({ children }: { children: React.ReactNode }) {
  // null = not yet loaded, undefined = loaded but no session
  const [session, setSession] = useState<object | null | undefined>(undefined)

  useEffect(() => {
    if (!supabase) {
      // Demo mode — always allow access
      setSession({})
      return
    }
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'SIGNED_OUT') {
        try {
          localStorage.removeItem('enrollment_draft')
        } catch {
          /* ignore */
        }
        useEnrollmentDraftStore.getState().resetEnrollment()
        useElectionsStore.getState().reset()
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-950">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!session) return <Navigate to="/login" replace />
  return <>{children}</>
}

// ─── Dashboard routes (pre vs post enrollment) ───────────────────────────────

function DashboardLegacyRedirect() {
  const enrollmentStatus = useEnrollmentDraftStore((s) => s.enrollmentStatus)
  const to = dashboardPath(enrollmentStatus === 'complete')
  return <Navigate to={to} replace />
}

function PreEnrollmentDashboardGate() {
  const enrollmentStatus = useEnrollmentDraftStore((s) => s.enrollmentStatus)
  if (enrollmentStatus === 'complete') {
    return <Navigate to={ROUTES.POST_ENROLLMENT_DASHBOARD} replace />
  }
  return <PreEnrollmentDashboard />
}

function PostEnrollmentDashboardGate() {
  const enrollmentStatus = useEnrollmentDraftStore((s) => s.enrollmentStatus)
  if (enrollmentStatus !== 'complete') {
    return <Navigate to={ROUTES.PRE_ENROLLMENT_DASHBOARD} replace />
  }
  return <PostEnrollmentDashboard />
}

// ─── Router ──────────────────────────────────────────────────────────────────

/** In the local demo bypass, a signed-in demo participant skips the auth screens; after a log-out they show as usual. */
function DemoAuthGate({ page }: { page: React.ReactNode }) {
  const { user } = useAuth()
  return ENV.LOCAL_DEMO_BYPASS && user ? <Navigate to={ROUTES.DASHBOARD} replace /> : <>{page}</>
}
const skipIfDemo = (page: React.ReactNode) => <DemoAuthGate page={page} />

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RootErrorBoundary />,
    children: [
      // Public auth routes — redirect root to /login
      { index: true, element: <Navigate to={ENV.LOCAL_DEMO_BYPASS ? ROUTES.DASHBOARD : '/login'} replace /> },
      { path: 'login', element: skipIfDemo(<LoginPage />) },
      { path: 'v1/login', element: skipIfDemo(<LoginPage />) },
      { path: 'signup', element: <Navigate to="/login" replace /> },
      { path: 'v1/signup', element: <Navigate to="/login" replace /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'v1/forgot-password', element: <ForgotPasswordPage /> },
      { path: 'auth', element: <Navigate to="/login" replace /> },
      { path: 'privacy', element: <PrivacyPolicyPage /> },
      { path: 'terms', element: <TermsOfServicePage /> },
      { path: 'help', element: withSuspense(HelpCenterPage) },

      // Legacy versioned auth (keeps old URLs working)
      {
        path: ':version',
        element: <ValidatedVersionRoute />,
        children: [
          // Carousel + form layout is implemented inside VerifyOTP (not router AuthLayout).
          { path: 'verify', element: withSuspense(VerifyOTP) },
          {
            element: <AuthLayout />,
            children: [
              { path: 'login', element: skipIfDemo(withSuspense(Login)) },
              { path: 'signup', element: <Navigate to="/login" replace /> },
              { path: 'forgot-password', element: withSuspense(ForgotPassword) },
              { path: 'reset-password', element: withSuspense(ResetPassword) },
            ],
          },
        ],
      },

      // Enrollment (no auth guard — users may enroll before full auth)
      {
        path: 'enrollment',
        element: <EnrollmentShell />,
        children: [
          { index: true, element: <Navigate to="plan" replace /> },
          { path: 'source', element: <Navigate to="/enrollment/contribution-source" replace /> },
          { path: 'quick', element: <CoreEnrollment /> },
          { path: 'plan', element: <PlanSelection /> },
          { path: 'contribution', element: <Contribution /> },
          { path: 'contribution-source', element: <ContributionSource /> },
          { path: 'auto-increase', element: <AutoIncrease /> },
          { path: 'auto-increase-setup', element: <AutoIncreaseSetup /> },
          { path: 'investment', element: <InvestmentStrategy /> },
          { path: 'readiness', element: <RetirementReadiness /> },
          { path: 'review', element: <ReviewEnrollment /> },
          { path: 'success', element: <EnrollmentSuccess /> },
        ],
      },

      // Protected app routes — require auth session
      {
        element: (
          <AuthGuard>
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          </AuthGuard>
        ),
        children: [
          { path: 'dashboard', element: <DashboardLegacyRedirect /> },
          { path: 'pre-enrollment-dashboard', element: <PreEnrollmentDashboardGate /> },
          { path: 'post-enrollment-dashboard', element: <PostEnrollmentDashboardGate /> },
          { path: 'enrollment/manage', element: <EnrollmentManagement /> },
          { path: 'enrollment/manage/:planId', element: <PlanDetail /> },
          { path: 'investments', element: withSuspense(InvestmentsPage) },
          { path: 'fees', element: withSuspense(FeeReportPage) },
          { path: 'documents', element: withSuspense(DocumentsPage) },
          { path: 'notifications', element: withSuspense(NotificationsPage) },
          { path: 'advisor', element: withSuspense(AdvisorPage) },
          { path: 'annuity-options', element: withSuspense(AnnuityOptionsPage) },
          { path: 'enrich', element: withSuspense(EnrichPage) },
          { path: 'enrich/:articleId', element: withSuspense(EnrichPage) },
          { path: 'retirement-goal', element: withSuspense(RetirementGoalPage) },
          { path: 'account-summary', element: withSuspense(AccountSummaryPage) },
          { path: 'service-requests', element: withSuspense(ServiceRequestsPage) },
          { path: 'outside-assets', element: withSuspense(OutsideAssetsPage) },
          { path: 'profile', element: withSuspense(ProfilePage) },
          { path: 'loans-withdrawals', element: withSuspense(LoansWithdrawalsPage) },
          { path: 'transactions', element: <TransactionCenter /> },
          { path: 'transactions/requests/:id', element: <RequestDetail /> },
          loanRoutes,
          withdrawalRoutes,
          transferRoutes,
          rebalanceRoutes,
          rolloverRoutes,
        ],
      },
    ],
  },
])

export default router
