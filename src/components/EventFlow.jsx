import { Card } from './ui.jsx';
import { useHub } from '../context/HubContext.jsx';

export default function EventFlow() {
  const { apps, recent, monitoring } = useHub();
  const eventStats = monitoring?.events_24h;
  const received = eventStats?.received;

  return (
    <Card className="flex flex-1 flex-col p-4 lg:p-5">
      <div className="pb-3">
        <h2 className="text-[15px] font-semibold text-ink">Event Flow</h2>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-ink tabular-nums">{received ?? 'Unavailable'}</span>
          <span className="text-sm font-medium text-slate-600">Events received in the last 24 hours</span>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center rounded-2xl bg-slate-50 px-5 py-8 text-center text-sm text-slate-500">
        Time-series history is unavailable; this view shows persisted event records only.
      </div>

      <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--row-divider)' }}>
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">Recent event records</div>
        {recent.length ? (
          <ol className="space-y-1.5">
            {recent.slice(0, 4).map((event) => {
              const app = apps.find((item) => item.source === event.source);
              return (
                <li key={event.id} className="hub-row flex items-center gap-2.5 text-xs">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: app?.color || '#94a3b8' }} />
                  <span className="w-16 shrink-0 tabular-nums text-text-secondary">{event.time}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{event.type}</span>
                  <span className="shrink-0 truncate text-[11px] text-text-secondary">→ {event.destination}</span>
                </li>
              );
            })}
          </ol>
        ) : <p className="text-xs text-slate-500">No event records are available.</p>}
      </div>
    </Card>
  );
}
