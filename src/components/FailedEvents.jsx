import { Link } from 'react-router-dom';
import { ArrowRight, Check, RotateCw } from 'lucide-react';
import { Button, DataTable, SourceTag } from './ui.jsx';
import { useHub } from '../context/HubContext.jsx';

export function RetryButton({ event }) {
  const { retry } = useHub();
  if (event.state === 'resolved') return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600"><Check size={14} /> Resolved</span>;
  const busy = event.state === 'retrying';
  return (
    <Button size="sm" variant="primary" loading={busy} disabled={busy} onClick={() => retry(event)} icon={RotateCw} aria-label={`Retry ${event.type}`}>
      {busy ? 'Retrying…' : 'Retry'}
    </Button>
  );
}

export default function FailedEvents() {
  const { failed, monitoring } = useHub();
  const totalCount = failed.length;
  const received = monitoring?.events_24h?.received;
  const failureRate = received > 0 ? Math.min(100, (monitoring.events_24h.failed / received) * 100) : null;

  const columns = [
    { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-white/60' },
    {
      key: 'type',
      label: 'Event Type',
      primary: true,
      mobileLabel: false,
      render: (r) => (
        <span className={`inline-flex items-center gap-1.5 font-medium ${r.state === 'resolved' ? 'text-white/50 line-through' : 'text-white'}`}>
          {r.state === 'resolved' && <Check size={13} className="text-accent" />}
          {r.type}
        </span>
      ),
    },
    { key: 'source', label: 'Source', mobile: false, render: (r) => <SourceTag source={r.source} /> },
    { key: 'attempts', label: 'Attempts', render: (r) => `${r.attempts}/${r.max}`, className: 'tabular-nums text-white/80' },
    { key: 'action', label: 'Action', mobileLabel: false, mobileAction: true, render: (r) => <RetryButton event={r} /> },
  ];
  return (
    <section className="card-dark flex flex-1 flex-col p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <h2 className="text-[15px] font-semibold text-white">Failed Events &amp; Recovery</h2>
          <p className="text-xs text-white/70">{monitoring?.events_24h ? `${monitoring.events_24h.failed} failed in 24 hours` : 'Failure count unavailable'}</p>
        </div>
        <Link to="/failed-events" className="flex items-center gap-1 text-xs font-medium text-accent hover:underline">
          View All <ArrowRight size={13} />
        </Link>
      </div>

      <div className="mb-3 rounded-2xl bg-white/5 px-3 py-2">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="text-white/80">{totalCount} failed event records</span>
          <span className="font-semibold text-gold-light">{failureRate == null ? 'Unavailable' : `${failureRate.toFixed(1)}% of received`}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          {failureRate != null && <div className="h-full rounded-full transition-all duration-300" style={{ width: `${failureRate}%`, background: 'linear-gradient(90deg, var(--gold-light), var(--gold))' }} />}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_190px]">
        <div className="min-w-0">
          <div className="[&_td]:text-white/85 [&_th]:text-white/60 [&_tr]:border-white/10">
            <DataTable
              label="Failed events and recovery"
              columns={columns}
              rows={failed.slice(0, 3)}
              empty="No failed events — everything is flowing."
              className="data-table-wrap--dark"
              mobileCardClassName="border-white/15 bg-white/10"
              mobileLabelClassName="text-white/50"
              mobileValueClassName="text-white/85"
            />
          </div>
        </div>
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-3.5">
          <div>
            <div className="text-xs font-semibold text-white">Retry processing</div>
            <div className="mt-1 text-[11px] font-medium text-white/70">Retries are queued; no destination connector is configured.</div>
          </div>
          <div className="mt-2 flex items-center justify-center rounded-xl border border-white/10 py-8 text-center text-xs text-white/50">
            Retry trend unavailable.
          </div>
        </div>
      </div>
    </section>
  );
}
