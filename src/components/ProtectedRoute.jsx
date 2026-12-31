import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';

export default function ProtectedRoute() {
  const { isAuthenticated, loading, user, logout } = useAuth();
  const location = useLocation();
  const [logoutError, setLogoutError] = useState('');

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      setLogoutError(error.message);
    }
  };

  if (loading) {
    return <div className="grid min-h-screen place-items-center text-sm text-slate-500" role="status">Checking your Django session…</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!user?.permissions?.includes(PERM.DASHBOARD_VIEW)) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <section className="card max-w-lg p-6 text-center">
          <h1 className="text-xl font-semibold text-ink">Application access required</h1>
          <p className="mt-2 text-sm text-slate-600">This account has no active Application Admin or Application Super Admin role. Contact a Super Admin for access.</p>
          {logoutError && <p className="mt-2 text-sm text-red-600" role="alert">{logoutError}</p>}
          <button type="button" className="glossy-btn mt-4 rounded-xl px-4 py-2 text-sm" onClick={handleLogout}>
            Sign out
          </button>
        </section>
      </main>
    );
  }

  return <Outlet />;
}
