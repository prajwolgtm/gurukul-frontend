import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../store/auth';

const ProtectedRoute = () => {
  const { loading, user } = useAuth();

  if (loading) return (
    <div role="status" className="portal-opening">
      <img src="/gurukul-official-logo.png?v=2" alt="" width="62" height="62" />
      <span>Opening Sri Sri Gurukul…</span>
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;

  return <Outlet />;
};

export default ProtectedRoute;
