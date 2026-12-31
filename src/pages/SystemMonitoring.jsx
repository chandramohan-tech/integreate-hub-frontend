import { Activity, CircleAlert, Database, Gauge, RefreshCw, Server, Webhook } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { Badge, Button, Card, CardHeader } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';

function value(valueToShow) {
  return valueToShow == null ? 'Unavailable' : Number(valueToShow).toLocaleString();
}

export default function SystemMonitoring() {
  const { hasPermission } = useAuth();
  const { apps, monitoring, hubLoading, hubError, refreshHubData } = useHub();
  const eventStats = monitoring?.events_24h;
  const database = monitoring?.database;
  const successRate = eventStats?.received > 0
    ? `${((eventStats.processed / eventStats.received) * 100).toFixed(1)}%`
    : 'Unavailable';
  const phase8 = monitoring?.phase8;

  const stats = [
    { label: 'Applications', amount: monitoring?.applications?.total, icon: Server },
    { label: 'Connected applications', amount: monitoring?.applications?.connected, icon: Activity },
    { label: 'Event routes', amount: monitoring?.event_routes, icon: Gauge },
    { label: 'Webhook endpoints', amount: monitoring?.webhooks?.configured, icon: Webhook },
  ];

  return (
    <>
      <PageHeader
        title="System Monitoring"
        description="Live database and persisted event-queue status. Host resource metrics are not collected."
        crumbs={[{ label: 'System Monitoring' }]}
        actions={<Button icon={RefreshCw} loading={hubLoading} onClick={refreshHubData}>Refresh</Button>}
      />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      {hubLoading && !monitoring && <Card className="mb-4 card-pad text-sm text-slate-500">Loading monitoring data…</Card>}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, amount, icon: Icon }) => (
          <Card key={label} className="card-pad">
            <div className="flex items-center justify-between text-sm text-slate-500"><span>{label}</span><Icon size={18} className="text-icon-default" /></div>
            <div className="mt-2 text-3xl font-semibold tabular-nums text-ink">{value(amount)}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        {hasPermission(PERM.WORKERS_VIEW) && <Card className="card-pad xl:col-span-3">
          <CardHeader title="Phase 8 synchronization workers" subtitle="Actual heartbeat and queue metadata; no fabricated host metrics." />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[
              ['Enabled schedules', phase8?.enabled_schedules],
              ['Due schedules', phase8?.due_schedules],
              ['Pending jobs', phase8?.pending_jobs],
              ['Running jobs', phase8?.running_jobs],
              ['Retry scheduled', phase8?.retry_scheduled_jobs],
              ['Successful jobs', phase8?.successful_jobs],
              ['Failed jobs', phase8?.failed_jobs],
              ['Blocked jobs', phase8?.blocked_jobs],
              ['Oldest pending seconds', phase8?.oldest_pending_job_age_seconds],
            ].map(([label, amount]) => <div key={label} className="rounded-2xl bg-slate-50 p-3"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 text-xl font-semibold">{amount ?? 'Unavailable'}</div></div>)}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div><div className="text-xs font-semibold text-slate-600">Schedulers</div>{phase8?.schedulers?.length ? phase8.schedulers.map((item) => <div key={item.id} className="text-sm">{item.id.slice(0, 8)} · {item.status} · {item.heartbeat_at ? new Date(item.heartbeat_at).toLocaleString() : 'No heartbeat'}</div>) : <p className="text-sm text-slate-500">No scheduler heartbeat.</p>}</div>
            <div><div className="text-xs font-semibold text-slate-600">Ingestion workers</div>{phase8?.workers?.length ? phase8.workers.map((item) => <div key={item.id} className="text-sm">{item.id.slice(0, 8)} · {item.status} · {item.heartbeat_at ? new Date(item.heartbeat_at).toLocaleString() : 'No heartbeat'}</div>) : <p className="text-sm text-slate-500">No worker heartbeat.</p>}</div>
          </div>
        </Card>}
        <Card className="card-pad xl:col-span-2">
          <CardHeader title="Host resource usage" subtitle="Unavailable; host metrics collection is not configured." />
          <div className="flex h-[200px] items-center justify-center text-sm text-slate-500">CPU, memory, disk, and network metrics are not collected.</div>
        </Card>
        <Card className="card-pad">
          <h2 className="text-[15px] font-semibold text-ink">Django database</h2>
          <div className="mt-3 flex items-center gap-2">
            <Database size={18} className="text-icon-default" />
            <Badge tone={database?.available ? 'green' : database ? 'red' : 'slate'} dot>
              {database ? (database.available ? 'Available' : `Unavailable (${database.error_type || 'database error'})`) : 'Status unavailable'}
            </Badge>
          </div>
          <p className="mt-3 text-xs text-slate-500">External application API health is unavailable and has not been probed.</p>
        </Card>

        <Card className="card-pad xl:col-span-3">
          <h2 className="mb-4 text-[15px] font-semibold text-ink">Event statistics (24h)</h2>
          <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
            {[
              ['Received', value(eventStats?.received)],
              ['Processing', value(eventStats?.processing)],
              ['Pending', value(eventStats?.pending)],
              ['Processed', value(eventStats?.processed)],
              ['Failed', value(eventStats?.failed)],
              ['Success rate', successRate],
            ].map(([label, amount]) => (
              <div key={label} className="rounded-2xl bg-slate-50 p-4">
                <div className="text-xs text-slate-500">{label}</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums text-ink">{amount}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="card-pad xl:col-span-3">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">Application status</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {apps.map((app) => (
              <div key={app.id} className="rounded-2xl bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink">{app.name}</span>
                  <Badge tone={app.connection === 'connected' ? 'green' : app.connection === 'error' ? 'red' : 'amber'} dot>{app.statusLabel}</Badge>
                </div>
                <p className="mt-2 text-xs text-slate-500">Uptime and request latency unavailable.</p>
              </div>
            ))}
            {!apps.length && <p className="text-sm text-slate-500">Application status unavailable.</p>}
          </div>
        </Card>
      </div>
    </>
  );
}
