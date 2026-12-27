import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';

// Components (not lazy — always needed)
import AppLayout from './components/layout/AppLayout';
import ErrorBoundary from './components/layout/ErrorBoundary';
import ProtectedRoute from './components/layout/ProtectedRoute';
import Logo from './components/layout/Logo';
import { CookieBanner } from './components/ui/CookieBanner';
import { queryClient } from './lib/queryClient';

// Pages — lazy-loaded so each page only loads when visited
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const CommandCenterPage = lazy(() => import('./pages/CommandCenterPage'));
const PipelinePage = lazy(() => import('./pages/PipelinePage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const ToolsPage = lazy(() => import('./pages/ToolsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const TeamPage = lazy(() => import('./pages/TeamPage'));
const SalesTrackingPage = lazy(() => import('./pages/SalesTrackingPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('./pages/TermsOfServicePage'));

// DevTools — only imported in development, excluded from production bundle by Vite
const DevTools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((m) => ({
        default: m.ReactQueryDevtools,
      }))
    )
  : null;

const PageFallback = () => (
  <div role="status" aria-label="กำลังโหลด" className="grid min-h-screen animate-pulse place-items-center">
    <Logo size={44} />
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Router>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              {/* Public routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/privacy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsOfServicePage />} />

              {/* Protected routes */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate replace to="/command" />} />
                <Route path="command" element={<CommandCenterPage />} />
                <Route path="pipeline" element={<PipelinePage />} />
                <Route path="customers" element={<CustomersPage />} />
                <Route path="dashboard" element={<Navigate replace to="/command" />} />
                <Route path="analytics" element={<AnalyticsPage />} />
                <Route path="sales" element={<SalesTrackingPage />} />
                <Route path="team" element={<TeamPage />} />
                <Route path="tools" element={<ToolsPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </Suspense>
        </Router>

        {/* ReactQueryDevtools — only rendered in dev, tree-shaken in production */}
        {DevTools && (
          <Suspense fallback={null}>
            <DevTools initialIsOpen={false} />
          </Suspense>
        )}
        <CookieBanner />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
