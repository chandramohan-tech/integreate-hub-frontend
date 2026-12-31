import { useEffect, useState } from 'react';
import { Pencil, Plus, Send, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { Badge, Button, Card, ConfirmDialog, DataTable, EntityFormModal, Modal, RowActions, SearchInput, Select, Toggle } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import usePagination from '../hooks/usePagination.js';
import { listCollections } from '../services/dataExplorerService.js';
import { getWebhookDeliveries, getWebhookDeliverySummary } from '../services/hubService.js';

const METHOD_TONE = { POST: 'blue', PUT: 'amber', GET: 'green', PATCH: 'violet' };

export default function WebhookConfiguration() {
  const { hasPermission } = useAuth();
  const { toast, apps, hubLoading, hubError, refreshHubData, eventDefinitions, webhooks: hooks, addWebhook, updateWebhook, deleteWebhook, simulateWebhook } = useHub();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [savedRowId, setSavedRowId] = useState(null);
  const [secretOnce, setSecretOnce] = useState(null);
  const [form, setForm] = useState({ name: '', source: '', url: 'https://', method: 'POST', event: '' });
  const [collections, setCollections] = useState([]);
  const [deliverySummary, setDeliverySummary] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyCount, setHistoryCount] = useState(0);
  const canManage = hasPermission(PERM.WEBHOOKS_MANAGE);
  const canIngestionManage = hasPermission(PERM.WEBHOOK_INGESTION_MANAGE);
  const rows = hooks.filter((h) => `${h.name} ${h.url} ${h.events.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  const pagination = usePagination(rows, { resetKey: q });
  const eventOptions = eventDefinitions.filter((event) => event.source === form.source).map((event) => event.type);

  useEffect(() => {
    setForm((current) => ({
      ...current,
      source: current.source || apps[0]?.source || '',
      event: current.event || eventDefinitions[0]?.type || '',
    }));
  }, [apps, eventDefinitions]);

  useEffect(() => {
    listCollections().then((value) => setCollections(Array.isArray(value) ? value : value.results || [])).catch(() => setCollections([]));
  }, []);

  useEffect(() => {
    Promise.all([getWebhookDeliverySummary(), getWebhookDeliveries({ page: historyPage, page_size: 25 })])
      .then(([summary, history]) => {
        setDeliverySummary(summary);
        setDeliveries(Array.isArray(history) ? history : history.results || []);
        setHistoryCount(Array.isArray(history) ? history.length : history.count || 0);
      })
      .catch(() => {
        setDeliverySummary(null);
        setDeliveries([]);
      });
  }, [historyPage]);

  const add = async (e) => {
    e.preventDefault();
    const record = await addWebhook({
      name: form.name, source: form.source, url: form.url, method: form.method,
      events: [form.event], enabled: true, collection: form.collection || null,
      ingestionStrategy: form.ingestionStrategy || 'EVENT_ONLY',
      eventTypePath: form.eventTypePath || '', eventIdPath: form.eventIdPath || '',
      timestampPath: form.timestampPath || '', payloadRecordPath: form.payloadRecordPath || '',
    });
    if (!record) return;
    setSavedRowId(record.id);
    setTimeout(() => setSavedRowId(null), 800);
    setQ('');
    pagination.setPage(1);
    setOpen(false);
    setForm({ name: '', source: form.source, url: 'https://', method: 'POST', event: '' });
    if (record.signingSecretOnce) setSecretOnce({ name: record.name, value: record.signingSecretOnce });
  };
  const saveEdit = async (values) => {
    const updated = await updateWebhook(editing.id, values);
    if (!updated) return false;
    setSavedRowId(editing.id);
    setTimeout(() => setSavedRowId(null), 800);
    return true;
  };
  const changeEnabled = async (webhook, enabled) => {
    const updated = await updateWebhook(webhook.id, { enabled });
    if (updated) toast(`${webhook.name} ${enabled ? 'enabled' : 'disabled'}`, 'info');
  };
  const editFields = [
    { key: 'name', label: 'Name', required: true },
    { key: 'url', label: 'Endpoint URL', type: 'url', required: true },
    { key: 'method', label: 'HTTP method', type: 'select', options: ['POST', 'PUT', 'PATCH'] },
    { key: 'events', label: 'Event subscriptions', type: 'multiselect', options: eventDefinitions.map((event) => event.type), required: true, fullWidth: true },
    { key: 'enabled', label: 'Enabled', type: 'toggle' },
    ...(canIngestionManage ? [
      { key: 'collection', label: 'Data collection', type: 'select', options: collections.map((item) => String(item.id)) },
      { key: 'ingestionStrategy', label: 'Ingestion strategy', type: 'select', options: ['EVENT_ONLY', 'API_RETRIEVE', 'DIRECT_PAYLOAD'] },
      { key: 'eventTypePath', label: 'Event type path' },
      { key: 'eventIdPath', label: 'Event ID path' },
      { key: 'timestampPath', label: 'Timestamp path' },
      { key: 'payloadRecordPath', label: 'Payload record path' },
    ] : []),
  ];
  const columns = [
    { key: 'name', label: 'Name', className: 'font-medium text-ink' },
    { key: 'url', label: 'Endpoint URL', primary: true, minWidth: 280, copyable: true, copyLabel: 'endpoint URL', render: (r) => <code className="text-xs text-slate-600">{r.url}</code> },
    { key: 'method', label: 'Method', render: (r) => <Badge tone={METHOD_TONE[r.method]}>{r.method}</Badge> },
    { key: 'events', label: 'Event Subscriptions', mobileFullWidth: true, render: (r) => <div className="flex flex-wrap gap-1">{r.events.map((e) => <Badge key={e} tone="slate">{e}</Badge>)}</div>, className: '!whitespace-normal min-w-[220px]' },
    { key: 'inbound', label: 'Inbound URL', render: (r) => <code className="text-xs text-slate-600">{r.inboundUrl || 'Unavailable'}</code> },
    { key: 'last', label: 'Last delivery', priority: 'low', className: 'text-slate-500' },
    { key: 'enabled', label: 'Enabled', render: (r) => <Toggle label={`Enable ${r.name}`} checked={r.enabled} onChange={(v) => { updateWebhook(r.id, { enabled: v }); toast(`${r.name} ${v ? 'enabled' : 'disabled'}`, 'info'); }} /> },
    { key: 'a', label: 'Actions', render: (r) => (
      <RowActions actions={[
        ...(canManage ? [
          { label: 'Simulate', icon: Send, disabled: !r.enabled, onClick: () => simulateWebhook(r.id) },
          { label: 'Edit', icon: Pencil, onClick: () => setEditing(r) },
          { label: 'Delete', icon: Trash2, danger: true, onClick: () => setDeleteTarget(r) },
        ] : []),
      ]} />) },
  ];
  return (
    <>
      <PageHeader title="Webhook Configuration" description="Manage webhook endpoints and the events they subscribe to." crumbs={[{ label: 'Webhook Configuration' }]}
        actions={<><SearchInput value={q} onChange={setQ} placeholder="Search webhooks" className="w-full sm:w-60" />{canManage && <Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>Add Webhook</Button>}</>} />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      {deliverySummary && (
        <div className="mb-4 grid gap-3 sm:grid-cols-5">
          {[
            ['Accepted', deliverySummary.accepted],
            ['Rejected', deliverySummary.rejected],
            ['Duplicate', deliverySummary.duplicate],
            ['Ingestion succeeded', deliverySummary.ingestion_succeeded],
            ['Ingestion failed', deliverySummary.ingestion_failed],
          ].map(([label, value]) => <Card key={label} className="card-pad"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 text-xl font-semibold">{value}</div></Card>)}
        </div>
      )}
      {deliverySummary?.per_endpoint?.length > 0 && (
        <Card className="mb-4 overflow-hidden">
          <CardHeader title="Per-endpoint delivery counts" />
          <div className="overflow-x-auto px-4 pb-4">
            <table className="w-full text-sm"><thead><tr className="border-y text-left text-xs text-slate-500"><th>Endpoint</th><th>Accepted</th><th>Rejected</th><th>Duplicate</th><th>Ingestion succeeded</th><th>Ingestion failed</th></tr></thead>
              <tbody>{deliverySummary.per_endpoint.map((item) => <tr key={item.endpoint_id} className="border-b"><td className="py-3">{item.endpoint_name}</td><td>{item.accepted}</td><td>{item.rejected}</td><td>{item.duplicate}</td><td>{item.ingestion_succeeded}</td><td>{item.ingestion_failed}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
      )}
      <Card className="mb-4 overflow-hidden">
        <CardHeader title="Webhook delivery history" subtitle="Received, rejected, duplicate and ingestion outcomes." />
        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full text-sm"><thead><tr className="border-y text-left text-xs text-slate-500"><th>Endpoint</th><th>Category</th><th>Status</th><th>Created</th><th>Ingestion job</th><th>Response</th></tr></thead>
            <tbody>{deliveries.map((item) => <tr key={item.id} className="border-b"><td className="py-3">{item.endpoint_name}</td><td>{item.category || '—'}</td><td>{item.status}</td><td>{item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</td><td>{item.ingestion_job || '—'}</td><td>{item.response_status ?? '—'}</td></tr>)}</tbody>
          </table>
          {!deliveries.length && <p className="p-6 text-center text-sm text-slate-500">No webhook deliveries recorded.</p>}
          {!!historyCount && <div className="flex items-center justify-between py-3 text-xs text-slate-500"><span>Page {historyPage} of {Math.max(1, Math.ceil(historyCount / 25))}</span><div className="flex gap-2"><Button size="sm" disabled={historyPage <= 1} onClick={() => setHistoryPage((value) => value - 1)}>Previous</Button><Button size="sm" disabled={historyPage >= Math.ceil(historyCount / 25)} onClick={() => setHistoryPage((value) => value + 1)}>Next</Button></div></div>}
        </div>
      </Card>
      <Card>
        <div data-no-reveal>
          <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading webhook endpoints…</p> : <DataTable key={pagination.page} className="pagination-rows-enter" columns={columns} rows={pagination.pageItems} highlightRowKey={savedRowId} empty="No webhook endpoints configured." />}</div>
          <Pagination pagination={pagination} />
        </div>
      </Card>
      {open && (
        <Modal
          title="Add webhook"
          onClose={() => setOpen(false)}
          footer={(
            <>
              <Button type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" form="webhook-form" variant="primary">Create webhook</Button>
            </>
          )}
        >
          <form id="webhook-form" onSubmit={add} className="space-y-3">
            <div><label className="label" htmlFor="wn">Name</label><input id="wn" required className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. CRM Lead Sync" /></div>
            <div><label className="label">Source application</label><Select label="Source application" value={form.source} onChange={(source) => setForm({ ...form, source, event: '' })} options={apps.map((app) => app.source)} /></div>
            {canIngestionManage && <div><label className="label">Data collection</label><Select label="Data collection" value={form.collection || ''} onChange={(collection) => setForm({ ...form, collection })} options={collections.map((item) => String(item.id))} /></div>}
            {canIngestionManage && <div><label className="label">Ingestion strategy</label><Select label="Ingestion strategy" value={form.ingestionStrategy || 'EVENT_ONLY'} onChange={(ingestionStrategy) => setForm({ ...form, ingestionStrategy })} options={['EVENT_ONLY', 'API_RETRIEVE', 'DIRECT_PAYLOAD']} /></div>}
            {canIngestionManage && <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Event type path</label><input className="input" value={form.eventTypePath || ''} onChange={(e) => setForm({ ...form, eventTypePath: e.target.value })} placeholder="event.type" /></div>
              <div><label className="label">Event ID path</label><input className="input" value={form.eventIdPath || ''} onChange={(e) => setForm({ ...form, eventIdPath: e.target.value })} placeholder="event.id" /></div>
            </div>}
            {canIngestionManage && <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Timestamp path</label><input className="input" value={form.timestampPath || ''} onChange={(e) => setForm({ ...form, timestampPath: e.target.value })} placeholder="event.timestamp" /></div>
              <div><label className="label">Payload record path</label><input className="input" value={form.payloadRecordPath || ''} onChange={(e) => setForm({ ...form, payloadRecordPath: e.target.value })} placeholder="data.records" /></div>
            </div>}
            <div><label className="label" htmlFor="wu">Endpoint URL</label><input id="wu" required type="url" className="input" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">HTTP method</label><Select label="HTTP method" value={form.method} onChange={(v) => setForm({ ...form, method: v })} options={['POST', 'PUT', 'PATCH']} /></div>
              <div><label className="label">Event</label><Select label="Event" value={form.event} onChange={(v) => setForm({ ...form, event: v })} options={eventOptions} /></div>
            </div>
            <p className="text-xs text-slate-500">Outbound delivery is not configured. Creating an endpoint does not send requests.</p>
          </form>
        </Modal>
      )}
      {editing && (
        <EntityFormModal
          title={`Edit ${editing.name}`}
          fields={editFields}
          initialValues={{
            name: editing.name, url: editing.url, method: editing.method,
            events: editing.events, enabled: editing.enabled,
            collection: editing.collection ? String(editing.collection) : '',
            ingestionStrategy: editing.ingestionStrategy || 'EVENT_ONLY',
            eventTypePath: editing.eventTypePath || '',
            eventIdPath: editing.eventIdPath || '',
            timestampPath: editing.timestampPath || '',
            payloadRecordPath: editing.payloadRecordPath || '',
          }}
          onClose={() => setEditing(null)}
          onSave={saveEdit}
          successMessage="Webhook updated"
        />
      )}
      {secretOnce && (
        <Modal title={`Signing secret for ${secretOnce.name}`} onClose={() => setSecretOnce(null)}>
          <p className="mb-3 text-sm text-slate-600">Copy this secret now and configure the sender to sign inbound requests with it. It will not be shown again.</p>
          <code className="block break-all rounded-lg bg-slate-100 p-3 text-xs">{secretOnce.value}</code>
          <Button className="mt-3" onClick={() => {
            if (!navigator.clipboard?.writeText) return toast('Clipboard access is unavailable', 'error');
            navigator.clipboard.writeText(secretOnce.value).then(() => toast('Signing secret copied', 'info')).catch(() => toast('Unable to copy the signing secret', 'error'));
          }}>Copy signing secret</Button>
        </Modal>
      )}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete webhook?"
          message={`Delete ${deleteTarget.name}? This action cannot be undone.`}
          confirmLabel="Delete webhook"
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => { deleteWebhook(deleteTarget.id); toast(`${deleteTarget.name} deleted`, 'info'); setDeleteTarget(null); }}
        />
      )}
    </>
  );
}
