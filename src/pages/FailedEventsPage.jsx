import { useState } from 'react';
import { Eye, RotateCw } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { RetryButton } from '../components/FailedEvents.jsx';
import { Button, Card, DataTable, Modal, RowActions, SearchInput, Select, SourceTag } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import usePagination from '../hooks/usePagination.js';

export default function FailedEventsPage() {
  const { apps, failed, hubLoading, hubError, refreshHubData, retryAll } = useHub();
  const [q, setQ] = useState(''); const [source, setSource] = useState('All sources');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const rows = failed.filter((e) => (source === 'All sources' || e.source === source) && `${e.type} ${e.error}`.toLowerCase().includes(q.toLowerCase()));
  const pagination = usePagination(rows, { resetKey: `${q}|${source}` });
  const open = failed.filter((e) => e.state !== 'resolved').length;
  const columns = [
    { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' },
    { key: 'type', label: 'Event Type', className: 'font-medium text-rose-600' },
    { key: 'source', label: 'Source', render: (r) => <SourceTag source={r.source} /> },
    { key: 'destination', label: 'Destination' },
    { key: 'error', label: 'Error', primary: true, minWidth: 260, render: (r) => <span className="text-slate-600">{r.error}</span>, className: '!whitespace-normal' },
    { key: 'attempts', label: 'Attempts', render: (r) => `${r.attempts}/${r.max}`, className: 'tabular-nums' },
    { key: 'a', label: 'Action', render: (r) => (
      <RowActions leading={<RetryButton event={r} />} actions={[
        { label: 'View error details', icon: Eye, onClick: () => setSelectedEvent(r) },
      ]} label={`Actions for ${r.type}`} />
    ) },
  ];
  return (
    <>
      <PageHeader title="Failed Events" description={`${open} failed event${open === 1 ? '' : 's'} awaiting action.`} crumbs={[{ label: 'Failed Events' }]}
        actions={<Button variant="primary" icon={RotateCw} onClick={retryAll}>Retry all</Button>} />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      <Card className="mb-5 card-pad"><div className="grid gap-3 sm:grid-cols-[1fr_200px]">
        <SearchInput value={q} onChange={setQ} placeholder="Search by event type or error" />
        <Select label="Source" value={source} onChange={setSource} options={['All sources', ...apps.map((app) => app.source)]} />
      </div></Card>
      <Card>
        <div data-no-reveal>
          <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading failed events…</p> : <DataTable key={pagination.page} className="pagination-rows-enter" columns={columns} rows={pagination.pageItems} empty="No failed events have been recorded." />}</div>
          <Pagination pagination={pagination} />
        </div>
      </Card>
      {selectedEvent && (
        <Modal title="Error details" onClose={() => setSelectedEvent(null)}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-xs font-medium text-slate-500">Event Type</dt><dd className="mt-1 break-all font-mono text-sm text-ink">{selectedEvent.type}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Time</dt><dd className="mt-1 text-sm text-ink">{selectedEvent.time}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Source</dt><dd className="mt-1 text-sm text-ink">{selectedEvent.source}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Destination</dt><dd className="mt-1 text-sm text-ink">{selectedEvent.destination}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-medium text-slate-500">Error</dt><dd className="mt-1 break-words text-sm text-ink">{selectedEvent.error}</dd></div>
            <div><dt className="text-xs font-medium text-slate-500">Attempts</dt><dd className="mt-1 text-sm text-ink">{selectedEvent.attempts} of {selectedEvent.max}</dd></div>
          </dl>
        </Modal>
      )}
    </>
  );
}
