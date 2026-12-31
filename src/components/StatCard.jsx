import { ArrowDown, ArrowUp } from 'lucide-react';

export default function StatCard({ icon: Icon, tone, value, label, delta, down }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: tone.bg, color: tone.fg }}><Icon size={22} /></span>
      <div>
        <div className="text-2xl font-semibold leading-none tracking-tight text-ink tabular-nums">{value}</div>
        <div className="mt-1 text-xs text-slate-500">{label}</div>
        <div className="mt-0.5 flex items-center gap-0.5 text-xs font-medium text-emerald-600">
          {down ? <ArrowDown size={12} /> : <ArrowUp size={12} />}{delta}
        </div>
      </div>
    </div>
  );
}
