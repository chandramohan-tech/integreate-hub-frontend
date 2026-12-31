import { HeartPulse } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, Badge } from './ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import { getApplicationStatus } from '../services/applicationService.js';

export default function ApplicationHealth() {
  const { apps } = useHub();
  return (
    <Card className="h-full">
      <CardHeader icon={HeartPulse} title="Application Health" />
      <ul className="px-3 pb-3">
        {apps.map((a) => {
          const Icon = a.icon;
          const meta = getApplicationStatus(a);
          return (
            <li key={a.id}>
              <Link to={`/applications/${a.id}`} className="hub-row flex items-center gap-3 rounded-2xl px-2 py-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: a.tint, color: a.color }}><Icon size={19} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{a.name}</span>
                  <span className="block text-xs text-slate-500">API: <span className="font-medium">Unavailable</span></span>
                  <span className="block text-xs text-slate-500">DB: <span className="font-medium">Unavailable</span></span>
                </span>
                <Badge tone={meta.tone} dot>{meta.label}</Badge>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
