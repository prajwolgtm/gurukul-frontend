import { useLanguage as usePageLanguage } from '../i18n/language';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../store/auth';

const ProtectedRoute = () => {
  const { t: translateLabel } = usePageLanguage();
  const location = useLocation();
  const { loading, user } = useAuth();

  if (loading) return (
    <div role="status" className="portal-opening">
      <img src="/gurukul-official-logo.png?v=2" alt="" width="62" height="62" />
      <span>{translateLabel("Opening Sri Sri Gurukul…")}</span>
    </div>
  );
  if (!user) return <Navigate to="/login" replace state={location.pathname === '/notifications'
    ? { notifications: location.search } : undefined} />;

  return <Outlet />;
};

export default ProtectedRoute;
