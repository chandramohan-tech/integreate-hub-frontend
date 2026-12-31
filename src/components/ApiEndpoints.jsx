import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Badge, Card } from './ui.jsx';
import { getApplicationStatus } from '../services/applicationService.js';
import { useHub } from '../context/HubContext.jsx';

export default function ApiEndpoints() {
  const { apps, apiEndpoints } = useHub();
  const connectedCount = apps.filter((app) => app.backendStatus === 'CONNECTED').length;
  const statusTone = apps.some((app) => app.backendStatus === 'ERROR')
    ? 'red'
    : apps.length > 0 && connectedCount === apps.length ? 'green' : 'amber';
  const statusText = apps.length
    ? `${connectedCount} of ${apps.length} connected`
    : 'Application status unavailable';

  return (
    <Card className="flex flex-1 flex-col justify-between p-4 lg:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">Integration Status</h2>
          <p className="text-xs text-slate-500">Application statuses from Django</p>
        </div>
        <Badge tone={statusTone} dot>{statusText}</Badge>
      </div>

      <div className="mt-3 rounded-2xl border border-row-divider bg-slate-50/70 p-3">
        <p className="text-xs font-medium text-ink">Application connection status</p>
        <p className="text-xs text-slate-500">API health, database health, and response latency are unavailable.</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {apps.map((app) => {
            const meta = getApplicationStatus(app);
            const toneClass = meta.tone === 'green' ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : meta.tone === 'amber' ? 'border-amber-100 bg-amber-50 text-amber-700' : meta.tone === 'red' ? 'border-rose-100 bg-rose-50 text-rose-700' : 'border-slate-200 bg-slate-100 text-slate-600';
            return (
              <span key={app.id} className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${toneClass}`}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: app.color }} />
                {app.source}: {meta.label}
              </span>
            );
          })}
        </div>
      </div>

      <div className="mt-3.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-ink">Implemented API Routes</span>
          <Link to="/api-management" className="flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline">
            Catalog <ArrowRight size={11} />
          </Link>
        </div>
        <ul>
          {apiEndpoints.slice(0, 4).map((endpoint) => (
            <li key={endpoint.id} className="hub-row flex items-center gap-2 border-t py-2 first:border-t-0" style={{ borderColor: 'var(--row-divider)' }}>
              <Badge tone="slate">{endpoint.method}</Badge>
              <code className="min-w-0 flex-1 truncate text-xs font-medium text-ink" title={endpoint.path}>{endpoint.path}</code>
              <span className="shrink-0 text-[11px] text-slate-500">{endpoint.status}</span>
            </li>
          ))}
          {!apiEndpoints.length && <li className="py-3 text-xs text-slate-500">API catalog unavailable.</li>}
        </ul>
      </div>
    </Card>
  );
}
