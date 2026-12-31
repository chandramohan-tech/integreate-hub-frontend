import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, AppWindow, Webhook, CalendarClock, Plug, ArrowLeftRight, TriangleAlert, ScrollText, ShieldCheck, Activity, Settings, Rocket, Users, X, Database } from 'lucide-react';
import { Portal } from './ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';

export const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, permission: PERM.DASHBOARD_VIEW },
  { label: 'Applications', to: '/applications', icon: AppWindow, permission: PERM.APPLICATIONS_VIEW },
  { label: 'Data Explorer', to: '/data-explorer', icon: Database, permission: PERM.DATA_COLLECTIONS_VIEW },
  { label: 'Webhook Configuration', to: '/webhook-configuration', icon: Webhook, permission: PERM.WEBHOOKS_VIEW },
  { label: 'Event Management', to: '/event-management', icon: CalendarClock, permission: PERM.EVENTS_MANAGE },
  { label: 'API Management', to: '/api-management', icon: Plug, permission: PERM.API_VIEW },
  { label: 'Entity Mapping', to: '/entity-mapping', icon: ArrowLeftRight, permission: PERM.MAPPINGS_MANAGE },
  { label: 'Failed Events', to: '/failed-events', icon: TriangleAlert, permission: PERM.EVENTS_VIEW },
  { label: 'Integration Logs', to: '/integration-logs', icon: ScrollText, permission: PERM.LOGS_VIEW },
  { label: 'System Monitoring', to: '/system-monitoring', icon: Activity, permission: PERM.MONITORING_VIEW },
  { label: 'User Management', to: '/user-management', icon: Users, permission: PERM.USERS_MANAGE },
  { label: 'Security & Access', to: '/security-access', icon: ShieldCheck, permission: PERM.SECURITY_MANAGE },
  { label: 'Settings', to: '/settings', icon: Settings, permission: PERM.SETTINGS_MANAGE },
];

export function Logo({ collapsed }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <rect width="34" height="34" rx="10" fill="#eff5ff" />
        <path d="M17 7 L26.5 26 H21.6 L17 16.6 L12.4 26 H7.5 Z" fill="#2563eb" />
        <path d="M12.8 22.2 H21.2" stroke="#93b4f5" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <div className={collapsed ? 'lg:hidden' : ''}>
        <div className="text-[17px] font-bold leading-none tracking-tight text-ink">AMINOID</div>
        <div className="mt-1 text-[10px] leading-none text-slate-500">One Ecosystem. Limitless Possibilities</div>
      </div>
    </div>
  );
}

export default function Sidebar({ drawerOpen, onCloseDrawer }) {
  const { hasPermission } = useAuth();
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onCloseDrawer(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, onCloseDrawer]);

  return (
    drawerOpen && (
      <Portal>
        <>
          <div className="drawer-backdrop lg:hidden" onClick={onCloseDrawer} aria-hidden="true" />
          <aside
            aria-label="Mobile Navigation"
            className={`mobile-drawer fixed inset-y-0 left-0 flex w-[320px] max-w-[85vw] flex-col border-r bg-white/95 px-3 py-4 shadow-soft backdrop-blur-md transition-transform duration-200 lg:hidden ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="mb-5 flex items-center justify-between px-2">
              <Logo />
              <button onClick={onCloseDrawer} aria-label="Close menu" className="rounded-lg p-1.5 text-icon-default hover:bg-slate-100"><X size={18} /></button>
            </div>

            <nav className="flex-1 space-y-0.5 overflow-y-auto">
              {NAV_ITEMS.filter(({ permission }) => hasPermission(permission)).map(({ label, to, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={onCloseDrawer}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-full px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'glossy-btn-navy' : 'text-slate-600 hover:bg-accent/15 hover:text-navy'}`}>
                  {() => (
                    <>
                      <Icon size={18} className="shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="mt-4 rounded-2xl border p-4 text-center" style={{ borderColor: '#dbe7fb', background: 'linear-gradient(180deg,#f5f9ff,#eaf2ff)' }}>
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-soft text-gold-deep shadow-sm"><Rocket size={22} /></div>
              <div className="mt-2.5 text-sm font-semibold text-ink">AMINOID</div>
              <div className="text-sm font-medium text-ink">Integration Hub</div>
              <div className="mt-1 text-xs text-slate-500">Connect • Automate • Grow</div>
            </div>
          </aside>
        </>
      </Portal>
    )
  );
}
