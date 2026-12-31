import { useState } from 'react';
import { Download, Eye } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { Button, Card, DataTable, Modal, RowActions, SearchInput, Select, SourceTag, StatusBadge, download } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import usePagination from '../hooks/usePagination.js';

export default function IntegrationLogs() {
  const { toast, logs, hubLoading, hubError, refreshHubData } = useHub();
  const [selectedLog, setSelectedLog] = useState(null);
  const [q, setQ] = useState(''); const [source, setSource] = useState('All sources'); const [status, setStatus] = useState('All');
  const rows = logs.filter((l) => (source === 'All sources' || l.source === source) && (status === 'All' || l.status === status) && `${l.type} ${l.message} ${l.destination}`.toLowerCase().includes(q.toLowerCase()));
  const pagination = usePagination(rows, { resetKey: `${q}|${source}|${status}` });
  const exportCsv = () => {
    const csv = ['time,source,event_type,destination,status,latency_ms,message', ...rows.map((r) => [r.time, r.source, r.type, r.destination, r.status, r.latency ?? '', r.message].map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))].join('\n');
    download('integration-logs.csv', csv, 'text/csv'); toast(`Exported ${rows.length} log entries`);
  };
  const columns = [
    { key: 'time', label: 'Timestamp', priority: 'low', className: 'tabular-nums text-slate-500' },
    { key: 'source', label: 'Source', render: (r) => <SourceTag source={r.source} /> },
    { key: 'type', label: 'Event Type', className: 'font-medium text-ink' },
    { key: 'destination', label: 'Destination' },
    { key: 'message', label: 'Message', primary: true, minWidth: 320, copyable: true, copyLabel: 'log message', className: 'text-slate-600' },
    { key: 'latency', label: 'Latency', priority: 'low', render: (r) => r.latency == null ? 'Unavailable' : `${r.latency}ms`, className: 'tabular-nums text-slate-500' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'action', label: 'Action', mobileAction: true, render: (r) => (
      <RowActions actions={[{ label: 'View details', icon: Eye, onClick: () => setSelectedLog(r) }]} label={`Actions for ${r.type}`} />
    ) },
  ];
  return (
    <>
      <PageHeader title="Integration Logs" description="Activity across all integrations, newest first." crumbs={[{ label: 'Integration Logs' }]} actions={<Button variant="primary" icon={Download} onClick={exportCsv}>Export CSV</Button>} />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      <Card className="mb-5 card-pad"><div className="grid gap-3 sm:grid-cols-[1fr_170px_150px]">
        <SearchInput value={q} onChange={setQ} placeholder="Search logs" />
        <Select label="Source" value={source} onChange={setSource} options={['All sources', 'CRM', 'HRM', 'Dialer', 'PM']} />
        <Select label="Status" value={status} onChange={setStatus} options={['All', 'Success', 'Warning', 'Failed']} />
      </div></Card>
      <Card>
        <div data-no-reveal>
          <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading logs…</p> : <DataTable key={pagination.page} className="pagination-rows-enter" columns={columns} rows={pagination.pageItems} empty="No integration logs recorded." />}</div>
          <Pagination pagination={pagination} />
        </div>
      </Card>
      {selectedLog && (
        <Modal title="Log details" onClose={() => setSelectedLog(null)}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-xs font-medium text-slate-500">Timestamp</dt><dd className="mt-1 text-sm text-ink">{selectedLog.time}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Source</dt><dd className="mt-1 text-sm text-ink">{selectedLog.source}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Event Type</dt><dd className="mt-1 break-all font-mono text-sm text-ink">{selectedLog.type}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Destination</dt><dd className="mt-1 text-sm text-ink">{selectedLog.destination}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Status</dt><dd className="mt-1 text-sm text-ink">{selectedLog.status}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Latency</dt><dd className="mt-1 text-sm text-ink">{selectedLog.latency == null ? 'Unavailable' : `${selectedLog.latency}ms`}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-medium text-slate-500">Message</dt><dd className="mt-1 break-words text-sm text-ink">{selectedLog.message}</dd></div>
          </dl>
        </Modal>
      )}
    </>
  );
}
