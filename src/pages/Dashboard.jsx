import { useEffect, useRef, useState } from 'react';
import { Activity, Check, CircleAlert } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import ApplicationCard from '../components/ApplicationCard.jsx';
import SystemOverview from '../components/SystemOverview.jsx';
import EventFlow from '../components/EventFlow.jsx';
import RecentEvents from '../components/RecentEvents.jsx';
import FailedEvents from '../components/FailedEvents.jsx';
import ApiEndpoints from '../components/ApiEndpoints.jsx';
import { Card, PortalTooltip } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import { getSummary } from '../services/dataExplorerService.js';

const UPTIME_COLORS = ['var(--deep-navy)', 'var(--navy)', 'var(--blue)', 'var(--gold)'];

function KpiCard({ label, value, detail, tone = 'blue', icon: Icon, error = false }) {
  const tones = {
    blue: { border: 'border-t-brand', icon: 'bg-blue-50 text-brand', detail: 'bg-blue-50 text-blue-700' },
    emerald: { border: 'border-t-emerald-500', icon: 'bg-emerald-50 text-emerald-600', detail: 'bg-emerald-50 text-emerald-700' },
    rose: { border: 'border-t-rose-500', icon: 'bg-rose-50 text-rose-600', detail: 'bg-rose-50 text-rose-700' },
    amber: { border: 'border-t-amber-500', icon: 'bg-amber-50 text-amber-600', detail: 'bg-amber-50 text-amber-700' },
  };
  const selected = tones[tone] || tones.blue;
  return (
    <article className={`glass-card border-t-[3px] ${selected.border} p-4 transition hover:-translate-y-0.5`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">{label}</span>
        {Icon && <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${selected.icon}`}><Icon size={14} /></span>}
      </div>
      <div className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${error ? 'text-rose-700' : 'text-deepnavy'}`}>{value}</div>
      {detail && <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${selected.detail}`}>{detail}</span>}
    </article>
  );
}

function UptimeDistribution() {
  const { apps } = useHub();
  const chartRef = useRef(null);
  const data = apps.filter((app) => Number.isFinite(app.uptime)).map((app) => ({ name: app.source, value: app.uptime, color: app.color }));
  const averageUptime = data.length ? data.reduce((total, app) => total + app.value, 0) / data.length : null;
  return (
    <Card className="flex flex-1 flex-col p-4 lg:p-5">
      <h2 className="pb-3 text-[15px] font-semibold text-deepnavy">Uptime Distribution</h2>
      <div className="flex flex-1 flex-col items-center gap-4 sm:flex-row">
        <div ref={chartRef} className="relative h-[120px] w-[120px] shrink-0" role="img" aria-label="Uptime distribution donut chart">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" innerRadius={38} outerRadius={54} paddingAngle={2} stroke="#FFFFFF" strokeWidth={2}>
                {data.map((d) => <Cell key={d.name} fill={d.color} />)}
              </Pie>
              <Tooltip content={<PortalTooltip containerRef={chartRef} />} formatter={(v) => `${v}%`} contentStyle={{ borderRadius: 10, border: '1px solid var(--border-strong)', fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-bold leading-none text-ink">{averageUptime == null ? 'Unavailable' : `${averageUptime.toFixed(1)}%`}</span>
            <span className="mt-0.5 text-[10px] text-slate-500">Uptime</span>
          </div>
        </div>
        <ul className="flex-1 space-y-1.5 text-xs">
          {apps.map((app) => (
            <li key={app.id} className="hub-row flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-slate-600">
                <span className="h-2 w-2 rounded-full" style={{ background: app.color }} />
                {app.source}
              </span>
              <span className="font-semibold tabular-nums text-ink">{Number.isFinite(app.uptime) ? `${app.uptime}%` : 'Unavailable'}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  useEffect(() => { document.title = 'Dashboard · AMINOID Integration Hub'; }, []);
  const [dataSummary, setDataSummary] = useState(null);
  const [dataSummaryError, setDataSummaryError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getSummary()
      .then((value) => {
        if (!cancelled) {
          setDataSummary(value);
          setDataSummaryError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataSummary(null);
          setDataSummaryError(true);
        }
      });
    return () => { cancelled = true; };
  }, []);
  const { apps, monitoring, hubLoading, appsError, hubError, refreshHubData } = useHub();
  const stats = monitoring?.events_24h;
  const phase8 = monitoring?.phase8;
  const phase8Error = Boolean(hubError);
  const connectedCount = apps.filter((app) => app.backendStatus === 'CONNECTED').length;
  const statusLabel = apps.length ? (apps.length > 0 && connectedCount === apps.length ? 'All applications connected' : `${connectedCount} of ${apps.length} applications connected`) : 'Application status unavailable';
  const successRate = stats?.received > 0 ? `${((stats.processed / stats.received) * 100).toFixed(1)}%` : 'Unavailable';

  return (
    <div className="space-y-3 sm:space-y-4">
      {(appsError || hubError) && (
        <Card className="card-pad" role="alert">
          <p className="text-sm text-rose-700">{appsError || hubError}</p>
          <button type="button" className="mt-2 text-sm font-medium text-blue-700" onClick={refreshHubData}>Retry loading dashboard data</button>
        </Card>
      )}
      {/* Dashboard heading */}
      <section>
        <div>
          <h1 className="text-[clamp(1.5rem,4vw+0.5rem,2.75rem)] font-bold leading-[1.1] tracking-tight text-deepnavy">AMINOID Integration Hub</h1>
          <p className="mt-1 text-sm text-slate-500">Current configuration and persisted integration activity</p>
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500">Operational Status</div>
              <span className="glossy-btn inline-flex items-center rounded-full px-3.5 py-1 text-xs font-semibold">
                Application status from Django
              </span>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500">Uptime</div>
              <span className="inline-flex items-center rounded-full border border-gold bg-white px-3.5 py-1 text-xs font-semibold text-gold-deep">
                Unavailable
              </span>
            </div>
            <div>
              <div className="mb-1 text-[11px] font-medium text-slate-500">{statusLabel}</div>
              <span className="glossy-btn-navy inline-flex items-center rounded-full px-3.5 py-1 text-xs font-semibold">
                {stats?.received ?? 'Unavailable'} Events
              </span>
            </div>
          </div>
        </div>

      </section>

      {/* KPI grid */}
      <section aria-label="Dashboard overview" className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Events Received" value={stats?.received ?? (hubLoading ? 'Loading…' : 'Unavailable')} detail="Last 24 hours" tone="blue" icon={Activity} />
        <KpiCard label="Events Processed" value={stats?.processed ?? (hubLoading ? 'Loading…' : 'Unavailable')} detail={`${successRate} success rate`} tone="emerald" icon={Check} />
        <KpiCard label="Failed Events" value={stats?.failed ?? (hubLoading ? 'Loading…' : 'Unavailable')} detail="Last 24 hours" tone="rose" icon={CircleAlert} />
        <KpiCard label="Stored Records" value={dataSummary?.total_stored_records ?? (dataSummaryError ? 'Error' : hubLoading ? 'Loading…' : 'Unavailable')} detail="Centralized data" tone="blue" error={dataSummaryError} />
        <KpiCard label="Data Collections" value={dataSummary?.configured_collections ?? (dataSummaryError ? 'Error' : hubLoading ? 'Loading…' : 'Unavailable')} detail="Configured" tone="emerald" error={dataSummaryError} />
        <KpiCard label="Failed Ingestion" value={dataSummary?.failed_ingestion_runs ?? (dataSummaryError ? 'Error' : hubLoading ? 'Loading…' : 'Unavailable')} detail="Recent runs" tone="rose" error={dataSummaryError} />
      </section>

      {/* Synchronization overview */}
      <section aria-labelledby="synchronization-overview-title">
        <div className="mb-2">
          <h2 id="synchronization-overview-title" className="text-[15px] font-semibold text-deepnavy">Synchronization Overview</h2>
          <p className="text-xs text-slate-500">Actual MySQL schedule and ingestion job status</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard label="Enabled Schedules" value={phase8?.enabled_schedules ?? (phase8Error ? 'Error' : hubLoading ? 'Loading…' : 'Unavailable')} detail="Automatic synchronization" tone="blue" error={phase8Error} />
          <KpiCard label="Pending Ingestion Jobs" value={phase8?.pending_jobs ?? (phase8Error ? 'Error' : hubLoading ? 'Loading…' : 'Unavailable')} detail="MySQL queue" tone="emerald" error={phase8Error} />
          <KpiCard label="Running Ingestion Jobs" value={phase8?.running_jobs ?? (phase8Error ? 'Error' : hubLoading ? 'Loading…' : 'Unavailable')} detail="Background processing" tone="amber" error={phase8Error} />
        </div>
      </section>

      {/* Compact 4 Application Summary Cards */}
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {apps.map((a) => <ApplicationCard key={a.id} app={a} />)}
      </div>

      {/* Row A: Event Flow (5) | System Overview (4) | Integration Stream & Health (3) */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-12">
        <div className="flex flex-col md:col-span-2 xl:col-span-5"><EventFlow /></div>
        <div className="flex flex-col xl:col-span-4"><SystemOverview /></div>
        <div className="flex flex-col xl:col-span-3"><ApiEndpoints /></div>
      </div>

      {/* Row B: Recent Events (4) | Failed Events & Recovery (5) | Uptime Distribution (3) */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-12">
        <div className="flex flex-col xl:col-span-4"><RecentEvents /></div>
        <div className="flex flex-col md:col-span-2 xl:col-span-5"><FailedEvents /></div>
        <div className="flex flex-col md:col-span-2 xl:col-span-3"><UptimeDistribution /></div>
      </div>
    </div>
  );
}
