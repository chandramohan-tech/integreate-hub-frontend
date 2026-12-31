import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, AlertTriangle, Bell, CheckCheck, CheckCircle2, ChevronDown, Clock, Download, Info, LogOut, Menu as MenuIcon, Settings, ShieldCheck, User } from 'lucide-react';
import { Menu, MenuItem, download } from './ui.jsx';
import { NAV_ITEMS } from './Sidebar.jsx';
import { useHub } from '../context/HubContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getApplicationStatus } from '../services/applicationService.js';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return now;
}
const NOTIFICATION_TONE = {
  red: { dot: 'bg-rose-500', tile: 'bg-rose-50 text-rose-700', Icon: AlertCircle },
  amber: { dot: 'bg-amber-500', tile: 'bg-amber-50 text-amber-700', Icon: AlertTriangle },
  blue: { dot: 'bg-blue-500', tile: 'bg-blue-50 text-blue-700', Icon: Info },
  green: { dot: 'bg-emerald-500', tile: 'bg-emerald-50 text-emerald-700', Icon: CheckCircle2 },
};

export default function Navbar({ onOpenDrawer }) {
  const now = useNow();
  const navigate = useNavigate();
  const location = useLocation();
  const primaryNavRef = useRef(null);
  const { apps, appsLoading, notifications, setNotifications, monitoring, apiEndpoints, toast } = useHub();
  const { user, logout, hasPermission } = useAuth();
  const visibleNavItems = NAV_ITEMS.filter(({ permission }) => hasPermission(permission));
  const unread = notifications.filter((n) => !n.read).length;
  const connectedCount = apps.filter((app) => getApplicationStatus(app).key === 'connected').length;
  const statusLabel = appsLoading
    ? 'Loading applications'
    : apps.length > 0 && connectedCount === apps.length
      ? 'All applications connected'
      : `${connectedCount} of ${apps.length} applications connected`;
  const statusTone = apps.length > 0 && connectedCount === apps.length ? 'green' : apps.some((app) => app.backendStatus === 'ERROR') ? 'red' : 'amber';
  const statusDot = statusTone === 'green' ? 'bg-emerald-500' : statusTone === 'red' ? 'bg-rose-500' : 'bg-amber-500';
  const date = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = now.toLocaleTimeString('en-GB');

  useEffect(() => {
    const nav = primaryNavRef.current;
    if (!nav) return undefined;
    const alignActiveItem = () => {
      if (window.innerWidth < 1024 || window.innerWidth >= 1280) return;
      const active = nav.querySelector('[aria-current="page"]');
      if (!active) return;
      const navRect = nav.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const inset = Number.parseFloat(getComputedStyle(nav).getPropertyValue('--nav-edge-inset')) || 0;
      if (activeRect.left < navRect.left + inset) {
        nav.scrollLeft += activeRect.left - navRect.left - inset;
      } else if (activeRect.right > navRect.right - inset) {
        nav.scrollLeft += activeRect.right - navRect.right + inset;
      }
    };
    const frame = requestAnimationFrame(alignActiveItem);
    const onResize = () => requestAnimationFrame(alignActiveItem);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, [location.pathname]);

  const handleDownloadReport = () => {
    download(
      'aminoid-integration-report.json',
      JSON.stringify({
        generatedAt: new Date().toISOString(),
        version: '1.0.0',
        applications: apps.map(({ name, uptime, status, api, db }) => ({ name, uptime, status, api, db })),
        overview24h: monitoring?.events_24h ?? null,
        endpoints: apiEndpoints.map(({ path, method, status, latency }) => ({ path, method, status, latency })),
      }, null, 2)
    );
    toast('Report downloaded');
  };

  return (
    <header className="app-header px-4 pt-4 sm:px-5 lg:px-6 lg:pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Logo capsule */}
        <div className="flex items-center gap-2">
          <button onClick={onOpenDrawer} aria-label="Open menu" className="glass-capsule flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-deepnavy hover:bg-white/80 lg:hidden">
            <MenuIcon size={18} />
          </button>
          <NavLink to="/dashboard" className="glass-capsule flex min-h-[44px] items-center gap-2 rounded-full py-1.5 pl-2 pr-2.5 min-[400px]:pr-4">
            <svg width="28" height="28" viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
              <rect width="34" height="34" rx="10" fill="#eff5ff" />
              <path d="M17 7 L26.5 26 H21.6 L17 16.6 L12.4 26 H7.5 Z" fill="#2563eb" />
              <path d="M12.8 22.2 H21.2" stroke="var(--gold)" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
            <span className="hidden truncate text-sm font-semibold tracking-tight text-deepnavy min-[400px]:inline">AMINOID Hub</span>
          </NavLink>
        </div>

        {/* Right capsules */}
        <div className="flex items-center gap-2">
          <div className="glass-capsule hidden items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-deepnavy md:flex" aria-live="off">
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <span>{statusLabel}</span>
            <span className="text-text-secondary/60">•</span>
            <span className="inline-flex items-center gap-1 text-slate-600">
              <Clock size={13} className="text-icon-default" />
              <span className="hidden xl:inline">{date}</span>
              <span className="tabular-nums">{time}</span>
            </span>
          </div>

          <button
            onClick={handleDownloadReport}
            aria-label="Download Report"
            title="Download Report"
            className="calm-download-button"
          >
            <Download size={15} />
            <span>Download Report</span>
          </button>

          <Menu panelClassName="header-notifications-menu" trigger={() => (
            <button aria-label={`Notifications, ${unread} unread`} className="glass-capsule relative flex h-11 w-11 items-center justify-center rounded-full text-deepnavy transition hover:bg-white/90">
              <Bell size={17} />
              {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-deepnavy">{unread}</span>}
            </button>
          )}>
            {() => (
              <div className="notification-menu" role="none">
                <div className="notification-menu-header" role="none">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-deepnavy">Notifications</span>
                    <span className="notification-count" aria-label={`${unread} unread`}>{unread}</span>
                  </div>
                  {notifications.length > 0 && <button type="button" role="menuitem" className="notification-mark-read" onClick={(e) => { e.stopPropagation(); setNotifications((n) => n.map((x) => ({ ...x, read: true }))); toast('All notifications marked as read', 'info'); }}>
                    <CheckCheck size={14} /> Mark all read
                  </button>}
                </div>
                <ul className="notification-menu-list" role="none">
                  {notifications.length ? notifications.map((n) => {
                    const tone = NOTIFICATION_TONE[n.tone] || NOTIFICATION_TONE.blue;
                    const Icon = tone.Icon;
                    return (
                      <li key={n.id} role="none">
                        <button type="button" role="menuitem" onClick={(e) => { e.stopPropagation(); setNotifications((list) => list.map((item) => (item.id === n.id ? { ...item, read: true } : item))); }}
                          className={`notification-row ${n.read ? '' : 'notification-row--unread'}`}>
                          <span className={`notification-icon ${tone.tile}`} aria-hidden="true"><Icon size={17} /></span>
                          <span className="notification-copy">
                            <span className="notification-title">{n.title}</span>
                            <span className="notification-body">{n.body}</span>
                            <span className="notification-time">{n.time}</span>
                          </span>
                          {!n.read && <span className={`notification-unread-dot ${tone.dot}`} aria-label="Unread" />}
                        </button>
                      </li>
                    );
                  }) : (
                    <li role="none" className="notification-empty">No notifications</li>
                  )}
                </ul>
              </div>
            )}
          </Menu>

          <Menu panelClassName="header-profile-menu" trigger={(open) => (
            <button aria-label="Profile menu" aria-expanded={open} className="glass-capsule flex min-h-[44px] items-center gap-2 rounded-full py-1 pl-1 pr-2.5 transition hover:bg-white/90">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-deepnavy text-[11px] font-semibold text-white">{user.initials}</span>
              <span className="hidden text-xs font-medium text-deepnavy sm:block">{user.name}</span>
              <ChevronDown size={13} className={`hidden text-slate-500 transition sm:block ${open ? 'rotate-180' : ''}`} />
            </button>
          )}>
            {(close) => (
              <div className="profile-menu" role="none">
                <div className="profile-menu-summary" role="none">
                  <span className="profile-menu-avatar" aria-hidden="true">{user.initials}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-deepnavy">{user.name}</span>
                    <span className="block truncate text-xs text-slate-500">{user.email}</span>
                    <span className="profile-menu-role">{user.role}</span>
                  </span>
                </div>
                <div className="profile-menu-items" role="none">
                  {hasPermission(PERM.USERS_MANAGE) && <MenuItem icon={User} onClick={() => { close(); navigate('/user-management'); }}>User Management</MenuItem>}
                  {hasPermission(PERM.SECURITY_MANAGE) && <MenuItem icon={ShieldCheck} onClick={() => { close(); navigate('/security-access'); }}>Security & Access</MenuItem>}
                  {hasPermission(PERM.SETTINGS_MANAGE) && <MenuItem icon={Settings} onClick={() => { close(); navigate('/settings'); }}>Settings</MenuItem>}
                  <div className="profile-menu-divider" role="separator" />
                  <MenuItem icon={LogOut} danger onClick={async () => {
                    close();
                    try {
                      await logout();
                      navigate('/login', { replace: true, state: { notice: 'You have been signed out' } });
                    } catch (error) {
                      toast(error.message, 'error');
                    }
                  }}>Sign out</MenuItem>
                </div>
              </div>
            )}
          </Menu>
        </div>
      </div>

      {/* Mobile/small-tablet status and time capsule */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 md:hidden">
        <div className="glass-capsule flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-deepnavy">
          <span className={`h-2 w-2 rounded-full ${statusDot}`} />
          <span>{statusLabel}</span>
          <span className="text-text-secondary/60">•</span>
          <Clock size={13} className="text-icon-default" />
          <span className="tabular-nums">{time}</span>
        </div>
      </div>

      {/* Horizontal pill-style nav capsule for desktop */}
      <nav aria-label="Primary" className="mt-2.5 hidden lg:block">
        <div className="primary-nav-viewport">
          <div ref={primaryNavRef} className="primary-nav-scroll glass-capsule flex items-center gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {visibleNavItems.map(({ label, to, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `primary-nav-link inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${isActive
                    ? 'glossy-btn-navy'
                    : 'text-deepnavy/80 hover:bg-white/60 hover:text-deepnavy'
                  }`
                }
              >
                {() => (
                  <>
                    <Icon size={14} className="shrink-0" />
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>
    </header>
  );
}
