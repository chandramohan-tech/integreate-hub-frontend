import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Applications from './pages/Applications.jsx';
import ApplicationDetails from './pages/ApplicationDetails.jsx';
import WebhookConfiguration from './pages/WebhookConfiguration.jsx';
import EventManagement from './pages/EventManagement.jsx';
import ApiManagement from './pages/ApiManagement.jsx';
import EntityMapping from './pages/EntityMapping.jsx';
import FailedEventsPage from './pages/FailedEventsPage.jsx';
import IntegrationLogs from './pages/IntegrationLogs.jsx';
import SecurityAccess from './pages/SecurityAccess.jsx';
import SystemMonitoring from './pages/SystemMonitoring.jsx';
import Settings from './pages/Settings.jsx';
import UserManagement from './pages/UserManagement.jsx';
import DataExplorer from './pages/DataExplorer.jsx';
import { APPLICATION_PERMISSIONS as PERM } from './constants/permissions.js';

function PermissionRoute({ permission, children }) {
  const { hasPermission } = useAuth();
  return hasPermission(permission) ? children : (
    <main className="grid min-h-[50vh] place-items-center p-6">
      <section className="card max-w-lg p-6 text-center">
        <h1 className="text-xl font-semibold text-ink">Access denied</h1>
        <p className="mt-2 text-sm text-slate-600">Your application role does not grant access to this page.</p>
      </section>
    </main>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [stage, setStage] = useState('enter');

  useEffect(() => {
    if (location.pathname !== displayLocation.pathname) {
      setStage('leave');
    }
  }, [location, displayLocation]);

  const handleAnimationEnd = () => {
    if (stage === 'leave') {
      setDisplayLocation(location);
      setStage('enter');
    }
  };

  return (
    <div
      className={stage === 'leave' ? 'page-leave' : 'page-enter'}
      onAnimationEnd={handleAnimationEnd}
    >
      <Routes location={location.pathname === displayLocation.pathname ? location : displayLocation}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<PermissionRoute permission={PERM.DASHBOARD_VIEW}><Dashboard /></PermissionRoute>} />
        <Route path="/applications" element={<PermissionRoute permission={PERM.APPLICATIONS_VIEW}><Applications /></PermissionRoute>} />
        <Route path="/applications/:appId" element={<PermissionRoute permission={PERM.APPLICATIONS_VIEW}><ApplicationDetails /></PermissionRoute>} />
        <Route path="/data-explorer" element={<PermissionRoute permission={PERM.DATA_COLLECTIONS_VIEW}><DataExplorer /></PermissionRoute>} />
        <Route path="/webhook-configuration" element={<PermissionRoute permission={PERM.WEBHOOKS_VIEW}><WebhookConfiguration /></PermissionRoute>} />
        <Route path="/event-management" element={<PermissionRoute permission={PERM.EVENTS_MANAGE}><EventManagement /></PermissionRoute>} />
        <Route path="/api-management" element={<PermissionRoute permission={PERM.API_VIEW}><ApiManagement /></PermissionRoute>} />
        <Route path="/entity-mapping" element={<PermissionRoute permission={PERM.MAPPINGS_MANAGE}><EntityMapping /></PermissionRoute>} />
        <Route path="/failed-events" element={<PermissionRoute permission={PERM.EVENTS_VIEW}><FailedEventsPage /></PermissionRoute>} />
        <Route path="/integration-logs" element={<PermissionRoute permission={PERM.LOGS_VIEW}><IntegrationLogs /></PermissionRoute>} />
        <Route path="/user-management" element={<PermissionRoute permission={PERM.USERS_MANAGE}><UserManagement /></PermissionRoute>} />
        <Route path="/security-access" element={<PermissionRoute permission={PERM.SECURITY_MANAGE}><SecurityAccess /></PermissionRoute>} />
        <Route path="/system-monitoring" element={<PermissionRoute permission={PERM.MONITORING_VIEW}><SystemMonitoring /></PermissionRoute>} />
        <Route path="/settings" element={<PermissionRoute permission={PERM.SETTINGS_MANAGE}><Settings /></PermissionRoute>} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />}
      />
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/*" element={<AnimatedRoutes />} />
        </Route>
      </Route>
    </Routes>
  );
}
