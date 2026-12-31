import { Link } from 'react-router-dom';
import { Badge, Card } from './ui.jsx';
import { getApplicationStatus } from '../services/applicationService.js';
import { useHub } from '../context/HubContext.jsx';

export default function SystemOverview() {
  const { apps, monitoring } = useHub();
  const connectedCount = apps.filter((app) => app.backendStatus === 'CONNECTED').length;
  const database = monitoring?.database;

  return (
    <Card className="flex flex-1 flex-col p-4 lg:p-5">
      <div className="flex items-start justify-between gap-2 pb-3">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">System Overview</h2>
          <p className="text-xs text-slate-500">{connectedCount} of {apps.length} applications connected</p>
        </div>
        <Badge tone={database?.available ? 'green' : database ? 'red' : 'slate'} dot>
          {database ? (database.available ? 'Database available' : 'Database unavailable') : 'Database status unavailable'}
        </Badge>
      </div>

      <ul className="flex flex-1 flex-col justify-between gap-2.5">
        {apps.map((app) => {
          const Icon = app.icon;
          const meta = getApplicationStatus(app);
          return (
            <li key={app.id}>
              <Link
                to={`/applications/${app.id}`}
                title={`${app.name} — ${meta.label}`}
                className="hub-row flex items-center gap-3 rounded-2xl border border-row-divider bg-slate-50/50 px-3.5 py-3"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: app.tint, color: app.color }}>
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-ink">{app.name}</div>
                  <div className="truncate text-xs text-slate-500">{app.authTypeLabel} · Uptime unavailable</div>
                </div>
                <Badge tone={meta.tone} dot className="shrink-0">{meta.label}</Badge>
              </Link>
            </li>
          );
        })}
        {!apps.length && <li className="py-8 text-center text-sm text-slate-500">Application status is unavailable.</li>}
      </ul>
    </Card>
  );
}
