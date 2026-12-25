import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { isLocalTrialActive } from '../../lib/localDb';

/**
 * Protected Route wrapper component
 * Redirects to login if user is not authenticated
 */
export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, needsNewPassword } = useAuth();
  const location = useLocation();

  // Show loading state while checking auth
  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas" role="status" aria-label="กำลังโหลด">
        <Loader2 size={22} className="animate-spin text-ink-3" />
      </div>
    );
  }

  if (needsNewPassword) return <Navigate to="/reset-password" replace />;

  // If not authenticated and not in local trial, redirect to login
  if (!isAuthenticated && !isLocalTrialActive()) {
    // Redirect to login page and remember where they were trying to go
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If authenticated, render the children (protected content)
  return children;
}
