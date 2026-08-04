import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../ui/Feedback';

/**
 * Route gate.
 *
 * Redirects are decided only once the session has finished restoring, otherwise
 * a hard refresh on a protected page would bounce the user to sign-in before the
 * token check completes. The attempted path is preserved so login can return
 * them to where they were going.
 */
export function ProtectedRoute({ role, requireOnboarding = true }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader label="Checking your session" />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  /* Wrong side of the marketplace — send them to their own home rather than a
     403, which is a dead end for someone who simply followed a stale link. */
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'supplier' ? '/supplier' : '/dashboard'} replace />;
  }

  if (requireOnboarding && !user.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}

/** Keeps signed-in users off the login and register pages. */
export function GuestRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) return <PageLoader label="Checking your session" />;

  if (isAuthenticated) {
    if (!user.onboardingCompleted) return <Navigate to="/onboarding" replace />;
    return <Navigate to={user.role === 'supplier' ? '/supplier' : '/'} replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
