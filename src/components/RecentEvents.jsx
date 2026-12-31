import { Link } from 'react-router-dom';
import { ArrowRight, FileText } from 'lucide-react';
import { Card, CardHeader, DataTable, SourceTag, StatusBadge } from './ui.jsx';
import { useHub } from '../context/HubContext.jsx';

export default function RecentEvents() {
  const { recent } = useHub();
  const columns = [
    { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' },
    { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
    { key: 'source', label: 'Source', render: (r) => <SourceTag source={r.source} /> },
    { key: 'status', label: 'Status', mobileFullWidth: true, render: (r) => <StatusBadge status={r.status} /> },
  ];
  return (
    <Card className="flex flex-1 flex-col p-4 lg:p-5">
      <div className="flex items-center justify-between gap-2 pb-3">
        <h2 className="text-[15px] font-semibold text-deepnavy">Recent Events</h2>
        <Link to="/event-management" className="flex items-center gap-1 text-xs font-medium text-brand hover:underline">View All <ArrowRight size={13} /></Link>
      </div>
      <div className="flex-1"><DataTable label="Recent events" columns={columns} rows={recent.slice(0, 5)} /></div>
    </Card>
  );
}
