import { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2, WandSparkles } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { Button, Card, ConfirmDialog, SearchInput, Select } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useHub } from '../context/HubContext.jsx';
import { fetchApplications } from '../services/applicationService.js';
import {
  createMapping,
  deleteMapping,
  getApiOperations,
  getMappings,
  listFrom,
  previewMapping,
  updateMapping,
} from '../services/hubService.js';

const TRANSFORMS = ['None', 'Trim', 'Lowercase', 'Uppercase', 'Number', 'Boolean', 'Integer', 'Decimal', 'Date', 'DateTime', 'ISO Date'];
const NULL_POLICIES = [
  { value: 'pass', label: 'Pass through' },
  { value: 'skip', label: 'Skip field' },
  { value: 'default', label: 'Use default' },
  { value: 'error', label: 'Report error' },
];

const emptyDraft = () => ({
  id: null,
  name: '',
  sourceApplicationId: '',
  destinationApplicationId: '',
  sourceOperation: '',
  destinationOperation: '',
  isActive: true,
  fields: [],
});

function readMapping(record) {
  return {
    id: record.id,
    name: record.name,
    sourceApplicationId: String(record.source_application_id),
    destinationApplicationId: String(record.destination_application_id),
    sourceOperation: record.source_operation ? String(record.source_operation) : '',
    destinationOperation: record.destination_operation ? String(record.destination_operation) : '',
    isActive: record.is_active,
    fields: (record.field_mappings || []).map((field, index) => ({
      id: `${record.id}-${index}`,
      src: field.src || field.source_field || '',
      dst: field.dst || field.destination_field || '',
      transform: field.transform || 'None',
      required: Boolean(field.required),
      nullPolicy: field.null_policy || 'pass',
      hasDefault: Object.prototype.hasOwnProperty.call(field, 'default'),
      defaultValue: Object.prototype.hasOwnProperty.call(field, 'default')
        ? JSON.stringify(field.default, null, 2)
        : '',
    })),
  };
}

function operationOptions(operations, applicationId) {
  return operations
    .filter((operation) => String(operation.application) === String(applicationId))
    .map((operation) => ({
      value: String(operation.id),
      label: `${operation.name} (${operation.method} ${operation.endpoint_path})`,
    }));
}

export default function EntityMapping() {
  const { toast } = useHub();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('mappings.manage');
  const [mappings, setMappings] = useState([]);
  const [applications, setApplications] = useState([]);
  const [operations, setOperations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [sampleInput, setSampleInput] = useState('{}');
  const [preview, setPreview] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const reload = async (preferredId = selectedId) => {
    setLoading(true);
    setError('');
    try {
      const [mappingPayload, applicationPayload, operationPayload] = await Promise.all([
        getMappings(),
        fetchApplications(),
        getApiOperations(),
      ]);
      const records = listFrom(mappingPayload);
      setMappings(records);
      setApplications(applicationPayload);
      setOperations(listFrom(operationPayload));
      if (preferredId && records.some((item) => item.id === preferredId)) {
        setSelectedId(preferredId);
        setDraft(readMapping(records.find((item) => item.id === preferredId)));
      } else if (records.length) {
        setSelectedId(records[0].id);
        setDraft(readMapping(records[0]));
      } else {
        setSelectedId(null);
        setDraft(emptyDraft());
      }
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const filteredMappings = useMemo(
    () => mappings.filter((item) => `${item.name} ${item.source} ${item.destination}`.toLowerCase().includes(query.toLowerCase())),
    [mappings, query],
  );

  const selectMapping = (record) => {
    setSelectedId(record.id);
    setDraft(readMapping(record));
    setPreview(null);
  };

  const startNew = () => {
    setSelectedId(null);
    setDraft({
      ...emptyDraft(),
      sourceApplicationId: applications[0] ? String(applications[0].backendId) : '',
      destinationApplicationId: applications[1] ? String(applications[1].backendId) : '',
    });
    setPreview(null);
  };

  const updateField = (fieldId, patch) => {
    setDraft((current) => ({
      ...current,
      fields: current.fields.map((field) => field.id === fieldId ? { ...field, ...patch } : field),
    }));
    setPreview(null);
  };

  const save = async (event) => {
    event.preventDefault();
    setError('');
    if (!draft.name.trim()) {
      setError('Enter a mapping name.');
      return;
    }
    if (!draft.sourceApplicationId || !draft.destinationApplicationId
      || draft.sourceApplicationId === draft.destinationApplicationId) {
      setError('Choose different source and destination applications.');
      return;
    }
    let fieldMappings;
    try {
      fieldMappings = draft.fields.map((field, index) => {
        const item = {
          src: field.src.trim(),
          dst: field.dst.trim(),
          transform: field.transform,
          required: field.required,
          null_policy: field.nullPolicy,
        };
        if (!item.src || !item.dst) throw new Error(`Mapping ${index + 1} needs both field paths.`);
        if (field.hasDefault) {
          item.default = JSON.parse(field.defaultValue);
        }
        return item;
      });
    } catch (parseError) {
      setError(parseError.message.startsWith('Mapping ') ? parseError.message : 'A default value must be valid JSON.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: draft.name.trim(),
        source_application_id: Number(draft.sourceApplicationId),
        destination_application_id: Number(draft.destinationApplicationId),
        source_operation: draft.sourceOperation ? Number(draft.sourceOperation) : null,
        destination_operation: draft.destinationOperation ? Number(draft.destinationOperation) : null,
        field_mappings: fieldMappings,
        is_active: draft.isActive,
      };
      const saved = draft.id
        ? await updateMapping(draft.id, payload)
        : await createMapping(payload);
      setSelectedId(saved.id);
      setDraft(readMapping(saved));
      setPreview(null);
      await reload(saved.id);
      toast('Entity mapping saved');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const runPreview = async () => {
    if (!draft?.id) {
      setError('Save the mapping before previewing it.');
      return;
    }
    let payload;
    try {
      payload = JSON.parse(sampleInput);
    } catch {
      setError('Sample input must be valid JSON.');
      return;
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      setError('Sample input must be a JSON object.');
      return;
    }
    setPreviewing(true);
    setError('');
    try {
      const response = await previewMapping(draft.id, payload);
      setPreview(response.mapped_payload);
    } catch (previewError) {
      setError(previewError.message);
      setPreview(null);
    } finally {
      setPreviewing(false);
    }
  };

  const removeMapping = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMapping(deleteTarget.id);
      setMappings((current) => current.filter((item) => item.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) {
        setSelectedId(null);
        setDraft(emptyDraft());
      }
      toast('Entity mapping deleted');
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Entity Mapping"
        description="Define, validate and preview reusable source-to-destination field mappings."
        crumbs={[{ label: 'Entity Mapping' }]}
        actions={canManage ? (
          <Button icon={Plus} variant="primary" onClick={startNew}>Create mapping</Button>
        ) : null}
      />
      {error && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{error}</p></Card>}
      {loading ? (
        <Card className="card-pad text-sm text-slate-500">Loading mappings…</Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
          <Card className="card-pad">
            <SearchInput value={query} onChange={setQuery} placeholder="Search mappings" />
            <div className="mt-3 space-y-2">
              {filteredMappings.map((mapping) => (
                <button
                  type="button"
                  key={mapping.id}
                  onClick={() => selectMapping(mapping)}
                  className={`w-full rounded-xl border p-3 text-left ${selectedId === mapping.id ? 'border-blue-300 bg-blue-50/70' : 'border-strong bg-white hover:bg-slate-50'}`}
                >
                  <span className="block truncate text-sm font-semibold text-ink">{mapping.name}</span>
                  <span className="mt-1 block truncate text-xs text-slate-500">
                    {mapping.source} → {mapping.destination}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {(mapping.field_mappings || []).length} fields · {mapping.is_active ? 'Active' : 'Inactive'}
                  </span>
                </button>
              ))}
              {filteredMappings.length === 0 && (
                <p className="py-5 text-center text-sm text-slate-500">
                  {mappings.length ? 'No mappings match this search.' : 'No mappings configured yet.'}
                </p>
              )}
            </div>
          </Card>

          {draft && (
            <div className="space-y-5">
              <Card className="card-pad">
                <form onSubmit={save} className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-ink">{draft.id ? 'Edit mapping' : 'New mapping'}</h2>
                      <p className="mt-1 text-sm text-slate-500">Applications are referenced by their database identifiers.</p>
                    </div>
                    {draft.id && canManage && (
                      <Button type="button" variant="danger" size="sm" icon={Trash2} onClick={() => setDeleteTarget(draft)}>
                        Delete
                      </Button>
                    )}
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="block">
                      <span className="label">Mapping name</span>
                      <input className="input" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required disabled={!canManage} />
                    </label>
                    <label className="flex items-center gap-2 self-end rounded-xl border border-strong px-3 py-2 text-sm text-ink">
                      <input type="checkbox" checked={draft.isActive} onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })} disabled={!canManage} />
                      Active
                    </label>
                    <label className="block">
                      <span className="label">Source application</span>
                      <select className="input" value={draft.sourceApplicationId} onChange={(event) => setDraft({ ...draft, sourceApplicationId: event.target.value, sourceOperation: '' })} disabled={!canManage}>
                        <option value="">Select application</option>
                        {applications.map((app) => <option key={app.backendId} value={app.backendId}>{app.name}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="label">Destination application</span>
                      <select className="input" value={draft.destinationApplicationId} onChange={(event) => setDraft({ ...draft, destinationApplicationId: event.target.value, destinationOperation: '' })} disabled={!canManage}>
                        <option value="">Select application</option>
                        {applications.map((app) => <option key={app.backendId} value={app.backendId}>{app.name}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="label">Source operation (optional)</span>
                      <select className="input" value={draft.sourceOperation} onChange={(event) => setDraft({ ...draft, sourceOperation: event.target.value })} disabled={!canManage}>
                        <option value="">Not associated</option>
                        {operationOptions(operations, draft.sourceApplicationId).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="label">Destination operation (optional)</span>
                      <select className="input" value={draft.destinationOperation} onChange={(event) => setDraft({ ...draft, destinationOperation: event.target.value })} disabled={!canManage}>
                        <option value="">Not associated</option>
                        {operationOptions(operations, draft.destinationApplicationId).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    </label>
                  </div>

                  <section>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-ink">Field mappings</h3>
                        <p className="text-xs text-slate-500">Use dot-separated paths and deterministic transforms.</p>
                      </div>
                      {canManage && <Button type="button" size="sm" icon={Plus} onClick={() => setDraft((current) => ({ ...current, fields: [...current.fields, { id: `new-${Date.now()}`, src: '', dst: '', transform: 'None', required: false, nullPolicy: 'pass', hasDefault: false, defaultValue: '' }] }))}>Add field</Button>}
                    </div>
                    <div className="space-y-3">
                      {draft.fields.map((field) => (
                        <div key={field.id} className="rounded-xl border border-strong bg-slate-50/70 p-3">
                          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_150px_150px]">
                            <label><span className="label">Source path</span><input className="input" value={field.src} onChange={(event) => updateField(field.id, { src: event.target.value })} placeholder="account.id" disabled={!canManage} /></label>
                            <label><span className="label">Destination path</span><input className="input" value={field.dst} onChange={(event) => updateField(field.id, { dst: event.target.value })} placeholder="customer.external_id" disabled={!canManage} /></label>
                            <Select label="Transform" value={field.transform} onChange={(transform) => updateField(field.id, { transform })} options={TRANSFORMS} disabled={!canManage} />
                            <Select label="Null handling" value={field.nullPolicy} onChange={(nullPolicy) => updateField(field.id, { nullPolicy })} options={NULL_POLICIES} disabled={!canManage} />
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-4">
                            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={field.required} onChange={(event) => updateField(field.id, { required: event.target.checked })} disabled={!canManage} />Required</label>
                            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={field.hasDefault} onChange={(event) => updateField(field.id, { hasDefault: event.target.checked, nullPolicy: event.target.checked ? 'default' : 'pass' })} disabled={!canManage} />Configure default</label>
                            {canManage && <Button type="button" variant="ghost" size="sm" onClick={() => setDraft((current) => ({ ...current, fields: current.fields.filter((item) => item.id !== field.id) }))}>Remove field</Button>}
                          </div>
                          {field.hasDefault && (
                            <label className="mt-3 block"><span className="label">Default value (JSON)</span><textarea className="input min-h-20 font-mono text-xs" value={field.defaultValue} onChange={(event) => updateField(field.id, { defaultValue: event.target.value })} placeholder='"Unknown"' disabled={!canManage} /></label>
                          )}
                        </div>
                      ))}
                      {draft.fields.length === 0 && <p className="rounded-xl border border-dashed border-strong py-6 text-center text-sm text-slate-500">Add a field to start the mapping.</p>}
                    </div>
                  </section>

                  {canManage && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" variant="primary" icon={Save} loading={saving}>Save mapping</Button>
                      {!draft.id && <Button type="button" onClick={reload}>Cancel</Button>}
                    </div>
                  )}
                </form>
              </Card>

              <Card className="card-pad">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-ink">Mapping preview</h2>
                    <p className="mt-1 text-xs text-slate-500">Local dry run only. No external request or event is created.</p>
                  </div>
                  <Button variant="primary" size="sm" icon={WandSparkles} loading={previewing} disabled={!canManage || !draft.id || !draft.isActive} onClick={runPreview}>Preview mapping</Button>
                </div>
                <label className="mt-4 block">
                  <span className="label">Sample JSON object</span>
                  <textarea className="input min-h-32 font-mono text-xs" value={sampleInput} onChange={(event) => setSampleInput(event.target.value)} placeholder='{"source": {"field": "value"}}' />
                </label>
                {preview !== null && (
                  <pre className="mt-4 max-h-80 overflow-auto rounded-xl bg-slate-950 p-4 text-xs text-slate-100" aria-label="Mapped preview result">{JSON.stringify(preview, null, 2)}</pre>
                )}
              </Card>
            </div>
          )}
        </div>
      )}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete entity mapping?"
          message={`Delete “${deleteTarget.name}”? Existing event routes referencing this mapping will prevent deletion.`}
          confirmLabel="Delete mapping"
          onClose={() => setDeleteTarget(null)}
          onConfirm={removeMapping}
        />
      )}
    </>
  );
}
