import { useEffect, useMemo, useRef, useState } from 'react';
import { Database, RefreshCw, Search, Trash2 } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { Badge, Button, Card, CardHeader, Modal } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import { useHub } from '../context/HubContext.jsx';
import { apiUrl } from '../services/apiUrl.js';
import {
  deleteCollection,
  getCollectionDeletionImpact,
  getCollectionRecords,
  getIngestionRuns,
  getSummary,
  ingestCollection,
  listCollections,
  previewCollection,
  createCollection,
  updateCollection,
  getIngestionJobs,
  getRecordDetail,
  retryIngestionJob,
  cancelIngestionJob,
  getRetentionPreview,
  executeRetention,
  listSchedules,
  createSchedule,
  updateSchedule,
  enableSchedule,
  disableSchedule,
  runScheduleNow,
} from '../services/dataExplorerService.js';

const fieldList = (value) => {
  if (!value) return [];
  return value.split(',').map((item) => item.trim()).filter(Boolean);
};

export default function DataExplorer() {
  const { hasPermission } = useAuth();
  const { apps, toast: hubToast } = useHub();
  const notify = hubToast;
  const [summary, setSummary] = useState(null);
  const [collections, setCollections] = useState([]);
  const [collectionId, setCollectionId] = useState('');
  const [records, setRecords] = useState(null);
  const [runs, setRuns] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [recordDetail, setRecordDetail] = useState(null);
  const pollInFlight = useRef(false);
  const [schedules, setSchedules] = useState([]);
  const [scheduleInterval, setScheduleInterval] = useState('1_HOUR');
  const [scheduleMode, setScheduleMode] = useState('SCHEDULED');
  const [customInterval, setCustomInterval] = useState(3600);
  const [retentionPreview, setRetentionPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [manageOpen, setManageOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteImpact, setDeleteImpact] = useState(null);
  const [confirmationName, setConfirmationName] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    name: '', identifier: '', application: '', operation: '', description: '',
    response_record_path: '', identity_fields: '', allowed_fields: '',
    display_fields: '', searchable_fields: '', filterable_fields: '', sortable_fields: '',
    field_types: '{}', is_active: true, retention_days: 0,
  });
  const [operations, setOperations] = useState([]);

  const canManage = hasPermission(PERM.DATA_COLLECTIONS_MANAGE);
  const canIngest = hasPermission(PERM.DATA_INGESTION_EXECUTE);
  const canScheduleView = hasPermission(PERM.SYNC_SCHEDULES_VIEW);
  const canScheduleManage = hasPermission(PERM.SYNC_SCHEDULES_MANAGE);
  const canSyncExecute = hasPermission(PERM.SYNC_EXECUTE);
  const canPauseResume = hasPermission(PERM.SYNC_PAUSE_RESUME);
  const canJobsView = hasPermission(PERM.JOBS_VIEW);
  const canJobsRetry = hasPermission(PERM.JOBS_RETRY);
  const canJobsCancel = hasPermission(PERM.JOBS_CANCEL);
  const canRetentionManage = hasPermission(PERM.RETENTION_MANAGE);
  const selected = collections.find((item) => String(item.id) === String(collectionId));
  const selectedSchedule = schedules.find((item) => String(item.collection) === String(collectionId));
  const currentJob = jobs
    .filter((item) => String(item.collection) === String(collectionId))
    .sort((a, b) => String(b.queued_at).localeCompare(String(a.queued_at)))[0];

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const schedulePromise = canScheduleView || canScheduleManage ? listSchedules() : Promise.resolve([]);
      const jobPromise = canJobsView ? getIngestionJobs() : Promise.resolve([]);
      const [summaryValue, collectionValue, runValue, scheduleValue, jobValue] = await Promise.all([
        getSummary(),
        listCollections(),
        getIngestionRuns(),
        schedulePromise,
        jobPromise,
      ]);
      setSummary(summaryValue);
      setCollections(Array.isArray(collectionValue) ? collectionValue : collectionValue.results || []);
      setRuns(Array.isArray(runValue) ? runValue : runValue.results || []);
      setSchedules(Array.isArray(scheduleValue) ? scheduleValue : scheduleValue.results || []);
      setJobs(Array.isArray(jobValue) ? jobValue : jobValue.results || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selectedSchedule) return;
    setScheduleInterval(selectedSchedule.interval || '1_HOUR');
    setScheduleMode(selectedSchedule.mode || 'SCHEDULED');
    setCustomInterval(selectedSchedule.custom_interval_seconds || 3600);
  }, [selectedSchedule?.id]);

  useEffect(() => {
    const active = jobs.some((job) => ['PENDING', 'RUNNING', 'RETRY_SCHEDULED'].includes(job.status));
    if (!active) return undefined;
    const timer = setInterval(async () => {
      if (pollInFlight.current) return;
      pollInFlight.current = true;
      try {
        const value = await getIngestionJobs();
        const next = Array.isArray(value) ? value : value.results || [];
        setJobs(next);
        if (next.some((job) => ['SUCCEEDED', 'FAILED', 'BLOCKED', 'CANCELLED'].includes(job.status))) {
          await load();
        }
      } catch {
        // Keep the existing status visible; the next bounded poll retries.
      } finally {
        pollInFlight.current = false;
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [jobs]);

  useEffect(() => {
    if (!collectionId && collections.length) setCollectionId(String(collections[0].id));
  }, [collections, collectionId]);

  useEffect(() => {
    if (!collectionId) {
      setRecords(null);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    getCollectionRecords(collectionId, { search, page, page_size: 25 })
      .then((value) => { if (!cancelled) setRecords(value); })
      .catch((recordError) => { if (!cancelled) setError(recordError.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [collectionId, search, page]);

  useEffect(() => {
    if (!form.application) {
      setOperations([]);
      return;
    }
    fetch(apiUrl(`/api/integrations/operations/?application=${form.application}`), { credentials: 'include' })
      .then((response) => response.ok ? response.json() : [])
      .then((value) => setOperations((Array.isArray(value) ? value : value.results || []).filter((operation) => (
        String(operation.application) === String(form.application) &&
        operation.method === 'GET' &&
        operation.is_active
      ))))
      .catch(() => setOperations([]));
  }, [form.application]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '', identifier: '', application: String(apps[0]?.backendId || ''),
      operation: '', description: '', response_record_path: '', identity_fields: '',
      allowed_fields: '', display_fields: '', searchable_fields: '', filterable_fields: '',
      sortable_fields: '', field_types: '{}', is_active: true, retention_days: 0,
    });
    setManageOpen(true);
  };

  const openEdit = () => {
    if (!selected) return;
    setEditing(selected);
    setForm({
      name: selected.name,
      identifier: selected.identifier,
      application: String(selected.application),
      operation: String(selected.operation),
      description: selected.description || '',
      response_record_path: selected.response_record_path || '',
      identity_fields: (selected.identity_fields || []).join(', '),
      allowed_fields: (selected.allowed_fields || []).join(', '),
      display_fields: (selected.display_fields || []).join(', '),
      searchable_fields: (selected.searchable_fields || []).join(', '),
      filterable_fields: (selected.filterable_fields || []).join(', '),
      sortable_fields: (selected.sortable_fields || []).join(', '),
      field_types: JSON.stringify(selected.field_types || {}, null, 2),
      is_active: selected.is_active,
      retention_days: selected.retention_days || 0,
    });
    setManageOpen(true);
  };

  const saveCollection = async () => {
    try {
      let fieldTypes = {};
      try { fieldTypes = JSON.parse(form.field_types); } catch { throw new Error('Field types must be valid JSON.'); }
      const body = {
        name: form.name,
        identifier: form.identifier,
        application: Number(form.application),
        operation: Number(form.operation),
        description: form.description,
        response_record_path: form.response_record_path,
        identity_fields: fieldList(form.identity_fields),
        allowed_fields: fieldList(form.allowed_fields),
        display_fields: fieldList(form.display_fields),
        searchable_fields: fieldList(form.searchable_fields),
        filterable_fields: fieldList(form.filterable_fields),
        sortable_fields: fieldList(form.sortable_fields),
        field_types: fieldTypes,
        is_active: form.is_active,
        retention_days: Number(form.retention_days),
      };
      const saved = editing ? await updateCollection(editing.id, body) : await createCollection(body);
      setManageOpen(false);
      notify?.(`Collection ${editing ? 'updated' : 'created'} successfully.`, 'success');
      await load();
      setCollectionId(String(saved.id));
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  const openDelete = async () => {
    if (!selected) return;
    setConfirmationName('');
    setDeleteImpact(null);
    setDeleteOpen(true);
    try { setDeleteImpact(await getCollectionDeletionImpact(selected.id)); } catch (impactError) { setError(impactError.message); }
  };

  const confirmDelete = async () => {
    if (!selected || deleting || confirmationName !== selected.name) return;
    setDeleting(true);
    try {
      await deleteCollection(selected.id, confirmationName);
      setDeleteOpen(false);
      setCollectionId('');
      await load();
      notify?.('Collection deleted.', 'success');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleIngest = async () => {
    if (!selected || !canIngest) return;
    setLoading(true);
    try {
      const run = await ingestCollection(selected.id, true);
      if (run.job_identifier || run.trigger_source) {
        notify?.(`Ingestion queued as job ${run.job_identifier || run.id}.`);
        await load();
        return;
      }
      notify?.(`Ingestion ${String(run.status).toLowerCase()}: ${run.records_retrieved} retrieved, ${run.records_created} created, ${run.records_updated} updated, ${run.records_rejected} rejected.`, run.status === 'SUCCEEDED' || run.status === 'PARTIAL' ? 'success' : 'error');
      await load();
      setPage(1);
    } catch (ingestError) {
      setError(ingestError.message);
      notify?.(ingestError.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleScheduleToggle = async () => {
    if (!selected) return;
    if (!selectedSchedule && !canScheduleManage) return;
    if (selectedSchedule && !canPauseResume && !canScheduleManage) return;
    try {
      let schedule = selectedSchedule;
      if (!schedule) {
        schedule = await createSchedule({
          name: `${selected.name} automatic sync`,
          application: selected.application,
          collection: selected.id,
          mode: scheduleMode,
          is_enabled: true,
          interval: scheduleInterval,
          custom_interval_seconds: scheduleInterval === 'CUSTOM' ? Number(customInterval) : null,
          maximum_retry_attempts: 3,
          retry_config: {},
        });
        setSchedules((items) => [...items, schedule]);
        notify('Synchronization schedule enabled.');
        return;
      }
      schedule = schedule.is_enabled ? await disableSchedule(schedule.id) : await enableSchedule(schedule.id);
      setSchedules((items) => items.map((item) => item.id === schedule.id ? schedule : item));
      notify('Synchronization schedule updated.');
    } catch (scheduleError) {
      setError(scheduleError.message);
    }
  };

  const handleScheduleSave = async () => {
    if (!selectedSchedule || !canScheduleManage) return;
    try {
      const schedule = await updateSchedule(selectedSchedule.id, {
        interval: scheduleInterval,
        mode: scheduleMode,
        custom_interval_seconds: scheduleInterval === 'CUSTOM' ? Number(customInterval) : null,
      });
      setSchedules((items) => items.map((item) => item.id === schedule.id ? schedule : item));
      notify?.('Synchronization schedule saved.');
    } catch (scheduleError) {
      setError(scheduleError.message);
    }
  };

  const handleJobRetry = async () => {
    if (!currentJob || !canJobsRetry) return;
    try {
      await retryIngestionJob(currentJob.id);
      notify?.('Ingestion job queued for retry.');
      await load();
    } catch (retryError) { setError(retryError.message); }
  };

  const handleJobCancel = async () => {
    if (!currentJob || !canJobsCancel) return;
    try {
      await cancelIngestionJob(currentJob.id);
      notify?.('Ingestion job cancellation requested.');
      await load();
    } catch (cancelError) { setError(cancelError.message); }
  };

  const handleScheduleRunNow = async () => {
    if (!selectedSchedule) return;
    try {
      await runScheduleNow(selectedSchedule.id);
      notify('Synchronization job queued.');
      await load();
    } catch (scheduleError) {
      setError(scheduleError.message);
    }
  };

  const displayFields = records?.display_fields || selected?.display_fields || selected?.allowed_fields || [];
  const totalPages = records ? Math.max(1, Math.ceil(records.count / records.page_size)) : 1;

  return (
    <>
      <PageHeader title="Data Explorer" description="Collect and explore approved application data." crumbs={[{ label: 'Data Explorer' }]}
        actions={<>{canManage && <Button onClick={openCreate}>Create Collection</Button>}</>} />

      <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        {[
          ['Connected applications', summary?.connected_applications_with_stored_data],
          ['Collections', summary?.configured_collections],
          ['Stored records', summary?.total_stored_records],
          ['Successful runs', summary?.successful_ingestion_runs],
          ['Failed runs', summary?.failed_ingestion_runs],
          ['Last success', summary?.last_successful_ingestion ? new Date(summary.last_successful_ingestion).toLocaleString() : 'Unavailable'],
        ].map(([label, value]) => (
          <Card key={label} className="p-4"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 text-xl font-semibold text-ink">{value ?? '—'}</div></Card>
        ))}
      </div>

      {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</div>}

      <div className="mt-5 grid gap-4 lg:grid-cols-4">
        <Card className="p-4 lg:col-span-1">
          <CardHeader title="Collection" />
          <label className="mt-3 block text-xs text-slate-500">Collection
            <select className="mt-1 w-full rounded-xl border px-3 py-2 text-sm" value={collectionId} onChange={(event) => { setCollectionId(event.target.value); setPage(1); }}>
              <option value="">Select collection</option>
              {collections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {(canScheduleView || canScheduleManage) && selected && (
            <div className="mt-3 space-y-2 text-sm">
              <div><Badge tone={selected.is_active ? 'green' : 'slate'} dot>{selected.is_active ? 'Active' : 'Inactive'}</Badge></div>
              <div className="text-slate-500">Last ingestion: <span className="text-ink">{selected.last_successful_ingestion_at ? new Date(selected.last_successful_ingestion_at).toLocaleString() : 'Unavailable'}</span></div>
            </div>
          )}
          {selected && (
            <div className="mt-4 border-t pt-3">
              <div className="text-xs font-semibold text-slate-600">Automatic synchronization</div>
              <select disabled={!canScheduleManage} className="mt-2 w-full rounded-xl border px-3 py-2 text-sm" value={scheduleInterval} onChange={(event) => setScheduleInterval(event.target.value)}>
                <option value="1_MINUTE">Every minute</option>
                <option value="5_MINUTES">Every 5 minutes</option>
                <option value="15_MINUTES">Every 15 minutes</option>
                <option value="30_MINUTES">Every 30 minutes</option>
                <option value="1_HOUR">Every hour</option>
                <option value="6_HOURS">Every 6 hours</option>
                <option value="12_HOURS">Every 12 hours</option>
                <option value="1_DAY">Every day</option>
                <option value="CUSTOM">Custom interval</option>
              </select>
              <select disabled={!canScheduleManage} className="mt-2 w-full rounded-xl border px-3 py-2 text-sm" value={scheduleMode} onChange={(event) => setScheduleMode(event.target.value)}>
                <option value="MANUAL">Manual</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="WEBHOOK">Webhook</option>
                <option value="HYBRID">Hybrid</option>
              </select>
              {scheduleInterval === 'CUSTOM' && <input disabled={!canScheduleManage} type="number" min="60" className="mt-2 w-full rounded-xl border px-3 py-2 text-sm" value={customInterval} onChange={(event) => setCustomInterval(event.target.value)} placeholder="Interval seconds (minimum 60)" />}
              <div className="mt-2 text-xs text-slate-500">
                {selectedSchedule?.is_enabled ? 'Enabled' : 'Disabled'} · Next: {selectedSchedule?.next_scheduled_execution ? new Date(selectedSchedule.next_scheduled_execution).toLocaleString() : 'Unavailable'}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedSchedule && canScheduleManage && <Button size="sm" onClick={handleScheduleSave}>Save schedule</Button>}
                {(canPauseResume || (!selectedSchedule && canScheduleManage)) && <Button size="sm" onClick={handleScheduleToggle}>{selectedSchedule?.is_enabled ? 'Pause' : (!selectedSchedule ? 'Create & enable' : 'Resume')}</Button>}
                  {canSyncExecute && selectedSchedule && <Button size="sm" onClick={handleScheduleRunNow}>Sync Now</Button>}
              </div>
            </div>
          )}
          {canJobsView && selected && currentJob && (
            <div className="mt-4 border-t pt-3">
              <div className="text-xs font-semibold text-slate-600">Current ingestion job</div>
              <div className="mt-1 text-sm">{currentJob.status} · attempt {currentJob.attempt_count}/{currentJob.maximum_attempts}</div>
              {currentJob.failure_message && <div className="mt-1 text-xs text-rose-600">{currentJob.failure_message}</div>}
              <div className="mt-2 flex gap-2">
                {canJobsRetry && ['FAILED', 'BLOCKED'].includes(currentJob.status) && <Button size="sm" onClick={handleJobRetry}>Retry</Button>}
                {canJobsCancel && !['RUNNING', 'SUCCEEDED', 'CANCELLED'].includes(currentJob.status) && <Button size="sm" variant="danger" onClick={handleJobCancel}>Cancel</Button>}
              </div>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {canIngest && <Button size="sm" icon={RefreshCw} loading={loading} onClick={handleIngest} disabled={!selected}>Fetch Data</Button>}
            {canManage && selected && <Button size="sm" onClick={openEdit}>Edit</Button>}
            {canManage && selected && <Button size="sm" variant="danger" icon={Trash2} onClick={openDelete}>Delete</Button>}
          </div>
          {selected && (
            <div className="mt-3 flex flex-wrap gap-2">
              {canRetentionManage && <Button size="sm" onClick={async () => {
                try { setRetentionPreview(await getRetentionPreview(selected.id)); } catch (previewError) { setError(previewError.message); }
              }}>Retention preview</Button>}
              {canRetentionManage && retentionPreview && <Button size="sm" variant="danger" disabled={!retentionPreview.enabled || retentionPreview.eligible_records === 0} onClick={async () => {
                if (!window.confirm(`Delete ${retentionPreview.eligible_records} expired records?`)) return;
                try {
                  const result = await executeRetention(selected.id);
                  notify?.(`Deleted ${result.deleted} expired records.`, 'success');
                  setRetentionPreview(await getRetentionPreview(selected.id));
                  await load();
                } catch (executionError) { setError(executionError.message); }
              }}>Delete expired records</Button>}
            </div>
          )}
          {canRetentionManage && retentionPreview && <div className="mt-2 text-xs text-slate-500">Retention: {retentionPreview.enabled ? `${retentionPreview.eligible_records} eligible record(s), cutoff ${new Date(retentionPreview.cutoff).toLocaleString()}` : 'Disabled (retention_days=0)'}</div>}
        </Card>

        <Card className="lg:col-span-3 overflow-hidden">
          <CardHeader title="Stored records" subtitle={records ? `${records.count} matching records` : 'No collection selected'} />
          <div className="flex gap-2 px-4 pb-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
              <input className="w-full rounded-xl border py-2 pl-9 pr-3 text-sm" placeholder="Search stored records" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </div>
          </div>
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading records…</p>
          ) : !records || !records.results?.length ? (
            <p className="p-8 text-center text-sm text-slate-500">No stored records.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-y bg-slate-50 text-left text-xs text-slate-500">{displayFields.map((field) => <th key={field} className="px-4 py-3">{field}</th>)}</tr></thead>
                <tbody>
                  {records.results.map((record) => (
                    <tr key={record.id} className="border-b cursor-pointer hover:bg-slate-50" onClick={async () => {
                      try { setRecordDetail(await getRecordDetail(record.id)); } catch (detailError) { setError(detailError.message); }
                    }}>
                      {displayFields.map((field) => <td key={field} className="max-w-64 truncate px-4 py-3">{typeof record.data?.[field] === 'object' ? JSON.stringify(record.data[field]) : String(record.data?.[field] ?? '—')}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {records && <div className="flex items-center justify-between px-4 py-3 text-xs text-slate-500"><span>Page {page} of {totalPages}</span><div className="flex gap-2"><Button size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button size="sm" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div>}
        </Card>
      </div>

      <Card className="mt-5 overflow-hidden">
        <CardHeader title="Ingestion history" />
        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full text-sm">
            <thead><tr className="border-y text-left text-xs text-slate-500"><th className="py-3">Application</th><th>Collection</th><th>Started</th><th>Status</th><th>Retrieved</th><th>Created</th><th>Updated</th><th>Rejected</th></tr></thead>
            <tbody>{runs.map((run) => <tr key={run.id} className="border-b"><td className="py-3">{run.application_name}</td><td>{run.collection_name}</td><td>{run.started_at ? new Date(run.started_at).toLocaleString() : '—'}</td><td>{run.status}</td><td>{run.records_retrieved}</td><td>{run.records_created}</td><td>{run.records_updated}</td><td>{run.records_rejected}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>

      {recordDetail && (
        <Modal title="Stored record details" onClose={() => setRecordDetail(null)}>
          <dl className="grid gap-3 text-sm">
            <div><dt className="text-slate-500">External identity</dt><dd className="break-all font-mono">{recordDetail.external_identity}</dd></div>
            <div><dt className="text-slate-500">Source update</dt><dd>{recordDetail.source_update_at ? new Date(recordDetail.source_update_at).toLocaleString() : 'Unavailable'}</dd></div>
            <div><dt className="text-slate-500">Data</dt><dd><pre className="max-h-80 overflow-auto rounded-lg bg-slate-50 p-3 text-xs">{JSON.stringify(recordDetail.data, null, 2)}</pre></dd></div>
          </dl>
        </Modal>
      )}

      {manageOpen && (
        <Modal title={editing ? `Edit ${editing.name}` : 'Create data collection'} onClose={() => setManageOpen(false)} footer={<><Button onClick={() => setManageOpen(false)}>Cancel</Button><Button variant="primary" onClick={saveCollection}>Save Collection</Button></>}>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['name', 'Collection name'],
              ['identifier', 'Collection identifier'],
              ['response_record_path', 'Response record path'],
              ['identity_fields', 'Identity fields (comma separated)'],
              ['allowed_fields', 'Allowed fields (comma separated)'],
              ['display_fields', 'Display fields (comma separated)'],
              ['searchable_fields', 'Searchable fields'],
              ['filterable_fields', 'Filterable fields'],
              ['sortable_fields', 'Sortable fields'],
              ['retention_days', 'Retention days'],
            ].map(([key, label]) => (
              <label key={key} className="text-xs text-slate-500">{label}<input className="mt-1 w-full rounded-xl border px-3 py-2 text-sm text-ink" value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))} /></label>
            ))}
            <label className="text-xs text-slate-500">Application
              <select className="mt-1 w-full rounded-xl border px-3 py-2 text-sm text-ink" value={form.application} onChange={(event) => setForm((current) => ({ ...current, application: event.target.value, operation: '' }))}><option value="">Select application</option>{apps.map((app) => <option key={app.backendId} value={app.backendId}>{app.name}</option>)}</select>
            </label>
            <label className="text-xs text-slate-500">GET operation
              <select className="mt-1 w-full rounded-xl border px-3 py-2 text-sm text-ink" value={form.operation} onChange={(event) => setForm((current) => ({ ...current, operation: event.target.value }))}><option value="">Select operation</option>{operations.map((operation) => <option key={operation.id} value={operation.id}>{operation.name}</option>)}</select>
            </label>
            <label className="sm:col-span-2 text-xs text-slate-500">Field types JSON<textarea className="mt-1 h-24 w-full rounded-xl border px-3 py-2 font-mono text-xs text-ink" value={form.field_types} onChange={(event) => setForm((current) => ({ ...current, field_types: event.target.value }))} /></label>
            <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} />Active</label>
          </div>
        </Modal>
      )}

      {deleteOpen && (
        <Modal title={`Delete ${selected?.name || 'collection'}?`} onClose={() => setDeleteOpen(false)} footer={<><Button disabled={deleting} onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" loading={deleting} disabled={deleting || confirmationName !== selected?.name || !deleteImpact?.deletion_allowed} onClick={confirmDelete}>Delete Collection</Button></>}>
          <p className="text-sm text-slate-600">This permanently removes the collection, stored records and ingestion history unless an active ingestion run is blocking it.</p>
          {deleteImpact && <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><div>Stored records: {deleteImpact.stored_records}</div><div>Ingestion runs: {deleteImpact.ingestion_runs}</div><div>Schedules: {deleteImpact.synchronization_schedules}</div><div>Ingestion jobs: {deleteImpact.ingestion_jobs}</div><div>Pending jobs: {deleteImpact.pending_jobs}</div><div>Pending retries: {deleteImpact.pending_retries}</div><div>Webhook associations: {deleteImpact.webhook_associations}</div><div className="mt-2 text-xs">{deleteImpact.cancellation_policy}</div>{!deleteImpact.deletion_allowed && <div className="mt-2 text-rose-700">Deletion is blocked by running ingestion jobs or uncertain execution state.</div>}</div>}
          <label className="mt-4 block text-sm">Type <strong>{selected?.name}</strong> to confirm<input className="mt-1 w-full rounded-xl border px-3 py-2" value={confirmationName} onChange={(event) => setConfirmationName(event.target.value)} /></label>
        </Modal>
      )}
    </>
  );
}
