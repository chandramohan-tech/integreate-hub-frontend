import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Pencil, Pause, Play, Plus, RefreshCw, Save } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { Button, Card, ConfirmDialog, DataTable, EntityFormModal, RowActions, SearchInput, Select, SourceTag, StatusBadge, Modal } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useHub } from '../context/HubContext.jsx';
import usePagination from '../hooks/usePagination.js';
import {
  getApiOperations,
  getMappings,
  getSynchronizationRuns,
  listFrom,
  reconcileEvent,
  startEventSynchronization,
} from '../services/hubService.js';

const parseObject = (text, label) => {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`${label} must be valid JSON.`);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return value;
};

const jsonText = (value) => JSON.stringify(value || {}, null, 2);

function makeSyncDraft(definition = null, applications = []) {
  if (definition) {
    return {
      id: definition.id,
      type: definition.type,
      sourceApplicationId: String(definition.sourceApplicationId || ''),
      destinationApplicationId: String(definition.destinationApplicationId || ''),
      sourceOperationId: String(definition.sourceOperationId || ''),
      destinationOperationId: String(definition.destinationOperationId || ''),
      entityMappingId: String(definition.entityMappingId || ''),
      description: definition.description || '',
      status: definition.status,
      synchronizationMode: definition.synchronizationMode || 'CREATE_ONLY',
      sourceInput: jsonText(definition.sourceInput),
      sourcePathParams: jsonText(definition.sourcePathParams),
      sourceQueryParams: jsonText(definition.sourceQueryParams),
      sourceRecordsPath: definition.sourceRecordsPath || '',
      sourceIdentityPath: definition.sourceIdentityPath || '',
      destinationIdentityPath: definition.destinationIdentityPath || '',
      destinationPathParameter: definition.destinationPathParameter || '',
    };
  }
  return {
    id: null,
    type: '',
    sourceApplicationId: applications[0] ? String(applications[0].backendId) : '',
    destinationApplicationId: applications[1] ? String(applications[1].backendId) : '',
    sourceOperationId: '',
    destinationOperationId: '',
    entityMappingId: '',
    description: '',
    status: 'Active',
    synchronizationMode: 'CREATE_ONLY',
    sourceInput: '{}',
    sourcePathParams: '{}',
    sourceQueryParams: '{}',
    sourceRecordsPath: '',
    sourceIdentityPath: '',
    destinationIdentityPath: '',
    destinationPathParameter: '',
  };
}

export default function EventManagement() {
  const {
    toast,
    apps,
    hubLoading,
    hubError,
    refreshHubData,
    recent,
    eventDefinitions: events,
    addEventDefinition,
    updateEventDefinition,
    runtimeCapabilities,
  } = useHub();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('events.manage');
  const [section, setSection] = useState('routes');
  const [q, setQ] = useState('');
  const [source, setSource] = useState('All sources');
  const [status, setStatus] = useState('All statuses');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [syncDraft, setSyncDraft] = useState(null);
  const [syncRuns, setSyncRuns] = useState([]);
  const [operations, setOperations] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [syncLoading, setSyncLoading] = useState(true);
  const [savingSync, setSavingSync] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [runningId, setRunningId] = useState(null);
  const [reconcileTarget, setReconcileTarget] = useState(null);

  const refreshSyncData = useCallback(async () => {
    setSyncLoading(true);
    setSyncError('');
    const requests = [
      getSynchronizationRuns(),
      ...(canManage ? [getApiOperations(), getMappings()] : []),
    ];
    const results = await Promise.allSettled(requests);
    if (results[0].status === 'fulfilled') setSyncRuns(listFrom(results[0].value));
    else setSyncError(results[0].reason?.message || 'Could not load synchronization run history.');
    if (canManage) {
      if (results[1]?.status === 'fulfilled') setOperations(listFrom(results[1].value));
      else setSyncError(results[1]?.reason?.message || 'Could not load API operations.');
      if (results[2]?.status === 'fulfilled') setMappings(listFrom(results[2].value));
      else setSyncError(results[2]?.reason?.message || 'Could not load entity mappings.');
    }
    setSyncLoading(false);
  }, [canManage]);

  useEffect(() => { refreshSyncData(); }, [refreshSyncData]);

  const rows = events.filter((event) => (
    (source === 'All sources' || event.source === source)
    && (status === 'All statuses' || event.status === status)
    && `${event.type} ${event.destination}`.toLowerCase().includes(q.toLowerCase())
  ));
  const definitions = usePagination(rows, { key: 'definitionsPage', resetKey: `${q}|${source}|${status}` });
  const processed = usePagination(recent, { key: 'processedPage' });
  const syncDefinitions = events.filter((event) => event.synchronizationEnabled);
  const syncHistory = usePagination(syncRuns, { key: 'syncHistoryPage' });
  const applicationSources = apps.map((app) => app.source);
  const applicationNames = apps.map((app) => app.name);
  const sourceOperations = operations.filter((operation) => (
    String(operation.application) === String(syncDraft?.sourceApplicationId)
    && operation.method === 'GET'
    && operation.is_active
  ));
  const destinationOperations = operations.filter((operation) => (
    String(operation.application) === String(syncDraft?.destinationApplicationId)
    && (syncDraft?.synchronizationMode === 'UPDATE_ONLY'
      ? ['PUT', 'PATCH'].includes(operation.method)
      : operation.method === 'POST')
    && operation.is_active
  ));
  const eligibleMappings = mappings.filter((mapping) => (
    String(mapping.source_application_id) === String(syncDraft?.sourceApplicationId)
    && String(mapping.destination_application_id) === String(syncDraft?.destinationApplicationId)
  ));
  const syncFeatureEnabled = Boolean(runtimeCapabilities?.synchronization_enabled);

  const flip = async (event) => {
    const nextStatus = event.status === 'Active' ? 'Paused' : 'Active';
    if (await updateEventDefinition(event.id, { status: nextStatus })) toast(`${event.type} ${nextStatus === 'Paused' ? 'paused' : 'resumed'}`, 'info');
  };
  const saveEdit = async ({ enabled, ...values }) => updateEventDefinition(editing.id, {
    type: values.type,
    source: values.source,
    destination: values.destination,
    status: enabled ? 'Active' : 'Paused',
  });
  const saveNew = async ({ enabled, ...values }) => {
    const saved = await addEventDefinition({ ...values, status: enabled ? 'Active' : 'Paused' });
    if (saved) setAdding(false);
    return saved;
  };
  const appCode = (name) => name === 'PM' || name === 'Project Management' ? 'PROJECT' : name;
  const editFields = [
    { key: 'type', label: 'Event type', required: true, fullWidth: true },
    { key: 'source', label: 'Source', type: 'select', options: applicationSources },
    { key: 'destination', label: 'Destination', type: 'select', options: applicationNames },
    { key: 'enabled', label: 'Enabled', type: 'toggle' },
  ];
  const newFields = [...editFields, { key: 'description', label: 'Description', fullWidth: true }];

  const runSync = async (definition) => {
    setRunningId(definition.id);
    setSyncError('');
    try {
      await startEventSynchronization(definition.id);
      toast('Synchronization queued for the background worker.', 'success');
      await refreshSyncData();
    } catch (error) {
      setSyncError(error.message);
    } finally {
      setRunningId(null);
    }
  };

  const completeReconciliation = async () => {
    if (!reconcileTarget) return;
    try {
      await reconcileEvent(reconcileTarget.event.id, reconcileTarget.outcome);
      toast(
        reconcileTarget.outcome === 'DELIVERED'
          ? 'Event marked delivered after manual verification.'
          : 'Event marked failed after manual verification; retry remains explicit.',
        'info',
      );
      setReconcileTarget(null);
      await refreshHubData();
    } catch (error) {
      setSyncError(error.message);
      setReconcileTarget(null);
    }
  };

  const saveSync = async (event) => {
    event.preventDefault();
    setSyncError('');
    if (!syncDraft.type.trim() || !syncDraft.sourceIdentityPath.trim()) {
      setSyncError('Synchronization name and source identity path are required.');
      return;
    }
    if (!syncDraft.sourceOperationId || !syncDraft.destinationOperationId || !syncDraft.entityMappingId) {
      setSyncError('Choose source and destination operations and an active entity mapping.');
      return;
    }
    if (syncDraft.synchronizationMode === 'UPDATE_ONLY'
      && (!syncDraft.destinationIdentityPath.trim() || !syncDraft.destinationPathParameter.trim())) {
      setSyncError('Update-only synchronization requires a mapped destination identity and its endpoint path parameter.');
      return;
    }
    let sourceInput;
    let sourcePathParams;
    let sourceQueryParams;
    try {
      sourceInput = parseObject(syncDraft.sourceInput, 'Source input');
      sourcePathParams = parseObject(syncDraft.sourcePathParams, 'Source path parameters');
      sourceQueryParams = parseObject(syncDraft.sourceQueryParams, 'Source query parameters');
    } catch (error) {
      setSyncError(error.message);
      return;
    }
    setSavingSync(true);
    const payload = {
      type: syncDraft.type.trim(),
      sourceApplicationId: Number(syncDraft.sourceApplicationId),
      destinationApplicationId: Number(syncDraft.destinationApplicationId),
      sourceOperationId: Number(syncDraft.sourceOperationId),
      destinationOperationId: Number(syncDraft.destinationOperationId),
      entityMappingId: Number(syncDraft.entityMappingId),
      description: syncDraft.description,
      status: syncDraft.status,
      synchronizationEnabled: true,
      synchronizationMode: syncDraft.synchronizationMode,
      sourceInput,
      sourcePathParams,
      sourceQueryParams,
      sourceRecordsPath: syncDraft.sourceRecordsPath.trim(),
      sourceIdentityPath: syncDraft.sourceIdentityPath.trim(),
      destinationIdentityPath: syncDraft.destinationIdentityPath.trim(),
      destinationPathParameter: syncDraft.destinationPathParameter.trim(),
    };
    try {
      const saved = syncDraft.id
        ? await updateEventDefinition(syncDraft.id, payload)
        : await addEventDefinition(payload);
      if (saved) {
        setSyncDraft(null);
        toast(syncDraft.id ? 'Synchronization configuration updated' : 'Synchronization configuration created');
        await Promise.all([refreshSyncData(), refreshHubData()]);
      }
    } catch (error) {
      setSyncError(error.message);
    } finally {
      setSavingSync(false);
    }
  };

  const columns = [
    { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
    { key: 'source', label: 'Source', render: (row) => <SourceTag source={row.source} /> },
    { key: 'destination', label: 'Destination', render: (row) => <span className="flex items-center gap-1.5 text-slate-600"><ArrowRight size={13} className="text-icon-default" />{row.destination}</span> },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'last', label: 'Last triggered', priority: 'low', className: 'tabular-nums text-slate-500' },
    { key: 'count', label: 'Events', priority: 'low', className: 'tabular-nums' },
    { key: 'action', label: 'Action', render: (row) => (
      <RowActions actions={[
        ...(canManage ? [{ label: 'Edit', icon: Pencil, onClick: () => setEditing(row) }] : []),
        ...(canManage ? [{ label: row.status === 'Active' ? 'Pause' : 'Resume', icon: row.status === 'Active' ? Pause : Play, onClick: () => flip(row) }] : []),
      ]} />) },
  ];

  return (
    <>
      <PageHeader
        title="Event Management"
        description="Manage internal event routes and explicitly initiated synchronization."
        crumbs={[{ label: 'Event Management' }]}
        actions={section === 'routes' && canManage ? <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add event route</Button> : null}
      />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><Button className="mt-2" onClick={refreshHubData}>Retry loading</Button></Card>}
      {syncError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{syncError}</p></Card>}
      <div role="tablist" aria-label="Event management sections" className="mb-5 flex flex-wrap gap-2">
        {[
          ['routes', 'Event routes'],
          ['synchronizations', 'Synchronizations'],
          ['history', 'Run history'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={section === value}
            onClick={() => setSection(value)}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold ${section === value ? 'border-blue-300 bg-blue-50 text-ink' : 'border-strong bg-white text-slate-600 hover:bg-slate-50'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {section === 'routes' && (
        <>
          <Card className="mb-5 card-pad">
            <div className="grid gap-3 sm:grid-cols-[1fr_180px_180px]">
              <SearchInput value={q} onChange={setQ} placeholder="Search event types or destinations" />
              <Select label="Source" value={source} onChange={setSource} options={['All sources', ...applicationSources]} />
              <Select label="Status" value={status} onChange={setStatus} options={['All statuses', 'Active', 'Paused']} />
            </div>
          </Card>
          <Card>
            <div data-no-reveal>
              <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading event routes…</p> : <DataTable key={definitions.page} className="pagination-rows-enter" columns={columns} rows={definitions.pageItems} empty="No event routes configured." />}</div>
              <Pagination pagination={definitions} />
            </div>
          </Card>
          <h2 className="mb-3 mt-7 text-base font-semibold text-ink">Latest events</h2>
          <Card>
            <div data-no-reveal>
              <div className="p-2">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading event history…</p> : <DataTable key={processed.page} className="pagination-rows-enter" rows={processed.pageItems} empty="No events have been received." columns={[
                { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' },
                { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
                { key: 'source', label: 'Source', render: (row) => <SourceTag source={row.source} /> },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
                ...(canManage ? [{
                  key: 'reconcile',
                  label: 'Reconcile',
                  render: (row) => row.state === 'uncertain' ? (
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" onClick={() => setReconcileTarget({ event: row, outcome: 'DELIVERED' })}>Delivered</Button>
                      <Button size="sm" variant="danger" onClick={() => setReconcileTarget({ event: row, outcome: 'NOT_DELIVERED' })}>Not delivered</Button>
                    </div>
                  ) : <span className="text-xs text-slate-400">—</span>,
                }] : []),
              ]} />}</div>
              <Pagination pagination={processed} />
            </div>
          </Card>
        </>
      )}

      {section === 'synchronizations' && (
        <div className="space-y-4">
          <Card className="card-pad">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">Manual synchronization</h2>
                <p className="mt-1 text-sm text-slate-500">Source records are retrieved with the configured GET operation, mapped, and queued as idempotent events. Saving never starts a run.</p>
              </div>
              {canManage && <Button variant="primary" icon={Plus} onClick={() => setSyncDraft(makeSyncDraft(null, apps))}>Create synchronization</Button>}
            </div>
            {!syncFeatureEnabled && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Synchronization execution is disabled by backend feature flags. Configurations can be prepared, but Sync Now is unavailable.</p>}
          </Card>
          {syncLoading ? <Card className="card-pad text-sm text-slate-500">Loading synchronization configurations…</Card> : syncDefinitions.length === 0 ? (
            <Card className="card-pad text-center text-sm text-slate-500">No synchronization configurations are enabled.</Card>
          ) : syncDefinitions.map((definition) => (
            <Card key={definition.id} className="card-pad">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-semibold text-ink">{definition.type}</h3>
                    <StatusBadge status={definition.status} />
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{definition.synchronizationMode === 'UPDATE_ONLY' ? 'Update only' : 'Create only'}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{definition.source} → {definition.destination}</p>
                  <p className="mt-1 text-xs text-slate-500">{definition.description || 'No description'} · {definition.count} routed events</p>
                  <p className="mt-1 text-xs text-slate-500">Source identity: <code>{definition.sourceIdentityPath}</code></p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canManage && <Button size="sm" variant="primary" icon={RefreshCw} loading={runningId === definition.id} disabled={!syncFeatureEnabled || definition.status !== 'Active' || Boolean(runningId)} onClick={() => runSync(definition)}>Sync Now</Button>}
                  {canManage && <Button size="sm" icon={Pencil} onClick={() => setSyncDraft(makeSyncDraft(definition, apps))}>Edit</Button>}
                  {canManage && <Button size="sm" variant="ghost" onClick={() => flip(definition)}>{definition.status === 'Active' ? 'Pause' : 'Resume'}</Button>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {section === 'history' && (
        <Card>
          <div className="flex items-center justify-between gap-3 px-4 pt-4">
            <div><h2 className="font-semibold text-ink">Synchronization run history</h2><p className="mt-1 text-xs text-slate-500">Queued events remain pending until an independently configured delivery worker confirms delivery.</p></div>
            <Button size="sm" icon={RefreshCw} loading={syncLoading} onClick={refreshSyncData}>Refresh</Button>
          </div>
          {syncLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading run history…</p> : (
            <div className="overflow-x-auto p-2">
              <table className="min-w-full text-left text-sm">
                <thead><tr className="text-xs text-slate-500"><th className="p-3">Synchronization</th><th className="p-3">Status</th><th className="p-3">Retrieved</th><th className="p-3">Queued</th><th className="p-3">Confirmed</th><th className="p-3">Failed</th><th className="p-3">Pending</th><th className="p-3">Started</th></tr></thead>
                <tbody>
                  {syncHistory.pageItems.map((run) => (
                    <tr key={run.id} className="border-t border-slate-100">
                      <td className="p-3"><span className="font-medium text-ink">{run.definition_name}</span><span className="block text-xs text-slate-500">{run.source} → {run.destination}</span></td>
                      <td className="p-3"><StatusBadge status={run.status.replaceAll('_', ' ')} /></td>
                      <td className="p-3 tabular-nums">{run.retrieved_records}</td>
                      <td className="p-3 tabular-nums">{run.queued_events}</td>
                      <td className="p-3 tabular-nums">{run.confirmed_deliveries}</td>
                      <td className="p-3 tabular-nums">{run.failed_records}</td>
                      <td className="p-3 tabular-nums">{run.pending_deliveries}</td>
                      <td className="p-3 text-xs text-slate-500">{run.created_at ? new Date(run.created_at).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                  {syncHistory.pageItems.length === 0 && <tr><td colSpan="8" className="p-8 text-center text-slate-500">No synchronization runs yet.</td></tr>}
                </tbody>
              </table>
              <Pagination pagination={syncHistory} />
            </div>
          )}
        </Card>
      )}

      {editing && (
        <EntityFormModal
          title={`Edit ${editing.type}`}
          fields={editFields}
          initialValues={{ type: editing.type, source: editing.source, destination: editing.destination, enabled: editing.status === 'Active' }}
          validator={(values) => events.some((event) => event.id !== editing.id && event.source === values.source && event.type.toLowerCase() === values.type.trim().toLowerCase()) ? { type: 'This source already has a route for that event type' } : {}}
          onClose={() => setEditing(null)}
          onSave={saveEdit}
          successMessage="Event type updated"
        />
      )}
      {adding && (
        <EntityFormModal
          title="Add event route"
          fields={newFields}
          initialValues={{ type: '', source: applicationSources[0] || '', destination: applicationNames.find((name) => appCode(name) !== appCode(applicationSources[0])) || '', enabled: true, description: '' }}
          validator={(values) => appCode(values.source) === appCode(values.destination) ? { destination: 'Choose a different destination application' } : events.some((event) => event.source === values.source && event.type.toLowerCase() === values.type.trim().toLowerCase()) ? { type: 'This source already has a route for that event type' } : {}}
          onClose={() => setAdding(false)}
          onSave={saveNew}
          successMessage="Event route created"
        />
      )}

      {syncDraft && (
        <Modal
          title={syncDraft.id ? 'Edit synchronization' : 'Create synchronization'}
          onClose={() => { setSyncDraft(null); setSyncError(''); }}
          footer={(
            <>
              <Button type="button" onClick={() => setSyncDraft(null)}>Cancel</Button>
              <Button type="submit" form="synchronization-form" variant="primary" icon={Save} loading={savingSync}>Save configuration</Button>
            </>
          )}
        >
          <form id="synchronization-form" onSubmit={saveSync} className="space-y-4">
            <p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800">Sync Now is always manual. This configuration only reads records and queues events; it does not execute destination writes automatically.</p>
            {syncError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{syncError}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label><span className="label">Synchronization name / event type</span><input className="input" value={syncDraft.type} onChange={(event) => setSyncDraft({ ...syncDraft, type: event.target.value })} required /></label>
              <label><span className="label">Mode</span><select className="input" value={syncDraft.synchronizationMode} onChange={(event) => setSyncDraft({ ...syncDraft, synchronizationMode: event.target.value, destinationOperationId: '' })}><option value="CREATE_ONLY">Create only (POST)</option><option value="UPDATE_ONLY">Update only (PUT/PATCH)</option></select></label>
              <label><span className="label">Source application</span><select className="input" value={syncDraft.sourceApplicationId} onChange={(event) => setSyncDraft({ ...syncDraft, sourceApplicationId: event.target.value, sourceOperationId: '', entityMappingId: '' })}><option value="">Select source</option>{apps.map((app) => <option key={app.backendId} value={app.backendId}>{app.name}</option>)}</select></label>
              <label><span className="label">Destination application</span><select className="input" value={syncDraft.destinationApplicationId} onChange={(event) => setSyncDraft({ ...syncDraft, destinationApplicationId: event.target.value, destinationOperationId: '', entityMappingId: '' })}><option value="">Select destination</option>{apps.map((app) => <option key={app.backendId} value={app.backendId}>{app.name}</option>)}</select></label>
              <label><span className="label">Source GET operation</span><select className="input" value={syncDraft.sourceOperationId} onChange={(event) => setSyncDraft({ ...syncDraft, sourceOperationId: event.target.value })}><option value="">Select GET operation</option>{sourceOperations.map((operation) => <option key={operation.id} value={operation.id}>{operation.name} — {operation.endpoint_path}</option>)}</select></label>
              <label><span className="label">Destination write operation</span><select className="input" value={syncDraft.destinationOperationId} onChange={(event) => setSyncDraft({ ...syncDraft, destinationOperationId: event.target.value })}><option value="">Select operation</option>{destinationOperations.map((operation) => <option key={operation.id} value={operation.id}>{operation.name} — {operation.method} {operation.endpoint_path}</option>)}</select></label>
              <label className="sm:col-span-2"><span className="label">Entity mapping</span><select className="input" value={syncDraft.entityMappingId} onChange={(event) => setSyncDraft({ ...syncDraft, entityMappingId: event.target.value })}><option value="">Select active mapping</option>{eligibleMappings.filter((mapping) => mapping.is_active).map((mapping) => <option key={mapping.id} value={mapping.id}>{mapping.name}</option>)}</select></label>
              <label className="sm:col-span-2"><span className="label">Description</span><textarea className="input min-h-20" value={syncDraft.description} onChange={(event) => setSyncDraft({ ...syncDraft, description: event.target.value })} /></label>
              <label><span className="label">Source record collection path (optional)</span><input className="input" value={syncDraft.sourceRecordsPath} onChange={(event) => setSyncDraft({ ...syncDraft, sourceRecordsPath: event.target.value })} placeholder="data.records" /></label>
              <label><span className="label">Source identity path</span><input className="input" value={syncDraft.sourceIdentityPath} onChange={(event) => setSyncDraft({ ...syncDraft, sourceIdentityPath: event.target.value })} placeholder="id" required /></label>
              {syncDraft.synchronizationMode === 'UPDATE_ONLY' && (
                <>
                  <label><span className="label">Mapped destination identity path</span><input className="input" value={syncDraft.destinationIdentityPath} onChange={(event) => setSyncDraft({ ...syncDraft, destinationIdentityPath: event.target.value })} placeholder="record.id" /></label>
                  <label><span className="label">Destination operation path parameter</span><input className="input" value={syncDraft.destinationPathParameter} onChange={(event) => setSyncDraft({ ...syncDraft, destinationPathParameter: event.target.value })} placeholder="id" /></label>
                </>
              )}
              <label className="sm:col-span-2"><span className="label">Source input JSON</span><textarea className="input min-h-24 font-mono text-xs" value={syncDraft.sourceInput} onChange={(event) => setSyncDraft({ ...syncDraft, sourceInput: event.target.value })} /></label>
              <label><span className="label">Source path parameters JSON</span><textarea className="input min-h-24 font-mono text-xs" value={syncDraft.sourcePathParams} onChange={(event) => setSyncDraft({ ...syncDraft, sourcePathParams: event.target.value })} /></label>
              <label><span className="label">Source query parameters JSON</span><textarea className="input min-h-24 font-mono text-xs" value={syncDraft.sourceQueryParams} onChange={(event) => setSyncDraft({ ...syncDraft, sourceQueryParams: event.target.value })} /></label>
            </div>
            {syncDraft.id && <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={syncDraft.status === 'Active'} onChange={(event) => setSyncDraft({ ...syncDraft, status: event.target.checked ? 'Active' : 'Paused' })} />Configuration active</label>}
            <p className="text-xs text-slate-500">Pagination comes from the source GET operation and remains subject to its configured page, record, duration and response-size limits. Upsert is not offered without a safe destination lookup contract.</p>
          </form>
        </Modal>
      )}
      {reconcileTarget && (
        <ConfirmDialog
          title={reconcileTarget.outcome === 'DELIVERED' ? 'Confirm delivery outcome?' : 'Confirm non-delivery outcome?'}
          message={reconcileTarget.outcome === 'DELIVERED'
            ? `Mark event ${reconcileTarget.event.id} as delivered only after verifying the destination.`
            : `Mark event ${reconcileTarget.event.id} as not delivered. A retry will still require a separate manual action.`}
          confirmLabel={reconcileTarget.outcome === 'DELIVERED' ? 'Confirm delivered' : 'Confirm not delivered'}
          onClose={() => setReconcileTarget(null)}
          onConfirm={completeReconciliation}
        />
      )}
    </>
  );
}
