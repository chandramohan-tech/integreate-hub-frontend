import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useScrollReveal } from '../hooks/useScrollReveal.js';
import { CheckCircle2, Download, Info, RotateCw, X, AlertCircle } from 'lucide-react';
import Sidebar from '../components/Sidebar.jsx';
import Navbar from '../components/Navbar.jsx';
import { Button, download, Portal } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';

function Toasts() {
  const { toasts, dismissToast } = useHub();
  const icon = { success: <CheckCircle2 size={17} className="text-emerald-500" />, info: <Info size={17} className="text-blue-500" />, error: <AlertCircle size={17} className="text-rose-500" /> };
  return (
    <Portal>
      <div className="toast-container pointer-events-none fixed bottom-4 right-4 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="card pointer-events-auto flex items-center gap-2.5 !bg-white px-4 py-3 text-sm text-slate-700" style={{ animation: 'pop .18s ease-out' }}>
            {icon[t.type] || icon.success}<span>{t.message}</span>
            {t.action && <button type="button" onClick={() => { t.action.onClick(); dismissToast(t.id); }} className="ml-auto rounded-lg px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50">{t.action.label}</button>}
          </div>
        ))}
      </div>
    </Portal>
  );
}

function Footer() {
  const { apps, apiEndpoints, monitoring, lastUpdated, refresh, toast } = useHub();
  const [spin, setSpin] = useState(false);
  const report = () => {
    download('aminoid-integration-report.json', JSON.stringify({
      generatedAt: new Date().toISOString(),
      version: '1.0.0',
      applications: apps.map(({ name, backendStatus, baseUrl, authTypeLabel }) => ({
        name,
        status: backendStatus,
        baseUrl: baseUrl || null,
        authentication: authTypeLabel,
        uptime: null,
        latency: null,
      })),
      overview24h: monitoring?.events_24h ?? null,
      endpoints: apiEndpoints.map(({ path, method, status, latency }) => ({ path, method, status, latency })),
    }, null, 2));
    toast('Report downloaded');
  };
  return (
    <footer className="border-t px-4 py-4 text-center text-xs text-slate-500 sm:px-6 lg:px-8" style={{ borderColor: 'var(--line)' }}>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
        <span>AMINOID Integration Hub v1.0.0 • Powered by Aminoid AI • Last Updated: <span className="tabular-nums">{lastUpdated}</span></span>
        <button aria-label="Refresh data" onClick={() => { setSpin(true); refresh(); setTimeout(() => setSpin(false), 700); }} className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50">
          <RotateCw size={13} className={spin ? 'animate-spin' : ''} />
        </button>
        <button onClick={report} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50">
          <Download size={12} /> Download Report
        </button>
      </div>
    </footer>
  );
}

export default function DashboardLayout() {
  const [drawer, setDrawer] = useState(false);
  const mainRef = useRef(null);
  const { pathname } = useLocation();
  useScrollReveal(mainRef);
  useEffect(() => { setDrawer(false); window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="min-h-[100dvh] p-2 md:p-5 lg:p-8">
      <Sidebar drawerOpen={drawer} onCloseDrawer={() => setDrawer(false)} />
      <div className="app-shell">
        <div className="panel-scroll flex flex-col">
          <Navbar onOpenDrawer={() => setDrawer(true)} />
          <main ref={mainRef} className="w-full flex-1 p-3 sm:p-4 lg:p-6"><Outlet /></main>
          <Footer />
        </div>
      </div>
      <Toasts />
    </div>
  );
}
