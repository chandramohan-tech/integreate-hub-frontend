import { useEffect, useMemo, useState } from 'react';
import { Activity, Code2, Database, KeyRound, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-react';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHub } from '../context/HubContext.jsx';
import { fetchApplications, updateApplication } from '../services/applicationService.js';
import {
  createApiOperation,
  createProviderDefinition,
  deleteApiOperation,
  deleteProviderDefinition,
  executeApiOperation,
  getApiOperations,
  getIntegrationRuntimeCapabilities,
  getOperationConnectorCatalog,
  getProviderDefinitions,
  listFrom,
  previewApiOperation,
  updateApiOperation,
  updateProviderDefinition,
} from '../services/hubService.js';
import { Badge, Button, Card, CardHeader, Modal, SearchInput, Tabs } from './ui.jsx';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const PAGINATION_STRATEGIES = [
  ['NONE', 'No pagination'],
  ['PAGE', 'Page-based'],
  ['OFFSET', 'Offset-based'],
  ['CURSOR', 'Cursor-based'],
  ['LINK', 'Link-based'],
];
const SENSITIVE_KEY_PARTS = ['authorization', 'password', 'secret', 'token', 'credential', 'api_key', 'apikey', 'cookie'];

function isSensitiveKey(key) {
  const normalized = String(key).toLowerCase().replaceAll('-', '_');
  return SENSITIVE_KEY_PARTS.some((part) => normalized.includes(part));
}

function hasCredentialPlaceholder(value) {
  if (Array.isArray(value)) return value.some(hasCredentialPlaceholder);
  if (value && typeof value === 'object') return Object.values(value).some(hasCredentialPlaceholder);
  if (typeof value !== 'string') return false;
  const placeholder = /\{\{\s*input\.([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)\s*\}\}/g;
  return [...value.matchAll(placeholder)].some((match) => match[1].split('.').some(isSensitiveKey));
}

function containsSensitiveKey(value) {
  if (Array.isArray(value)) return value.some(containsSensitiveKey);
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).some(([key, item]) => isSensitiveKey(key) || containsSensitiveKey(item));
}

function hasMalformedPlaceholder(value) {
  if (Array.isArray(value)) return value.some(hasMalformedPlaceholder);
  if (value && typeof value === 'object') return Object.values(value).some(hasMalformedPlaceholder);
  if (typeof value !== 'string') return false;
  const placeholder = /\{\{\s*input\.[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*\s*\}\}/g;
  const remainder = value.replace(placeholder, '');
  return remainder.includes('{{') || remainder.includes('}}');
}

function parseObject(text, label) {
  let value;
  try {
    value = JSON.parse(text || '{}');
  } catch {
    throw new Error(`${label} must contain valid JSON.`);
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return value;
}

function parseJson(text, label) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} must contain valid JSON.`);
  }
}

function jsonText(value) {
  return JSON.stringify(value ?? {}, null, 2);
}

function Field({ label, children, hint, error }) {
  return (
    <div className="min-w-0">
      <span className="label">{label}</span>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

function SectionTitle({ icon: Icon, title, description }) {
  return (
    <div className="mb-3 flex items-start gap-2">
      <Icon size={16} className="mt-0.5 shrink-0 text-brand" />
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {description && <p className="text-xs text-slate-500">{description}</p>}
      </div>
    </div>
  );
}

function KeyValueEditor({ label, entries, onChange, placeholderKey, placeholderValue }) {
  const rows = Object.entries(entries || {});
  const updateRow = (index, key, value) => {
    const next = rows.map(([rowKey, rowValue], rowIndex) => (
      rowIndex === index ? [key, value] : [rowKey, rowValue]
    ));
    onChange(Object.fromEntries(next.filter(([rowKey]) => rowKey.trim())));
  };
  const removeRow = (index) => onChange(Object.fromEntries(rows.filter((_, rowIndex) => rowIndex !== index)));
  const addRow = () => onChange({ ...entries, '': '' });

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="label mb-0">{label}</p>
        <Button type="button" size="sm" icon={Plus} onClick={addRow}>Add row</Button>
      </div>
      <div className="space-y-2">
        {rows.map(([key, value], index) => (
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2" key={`${label}-${index}`}>
            <input className="input" aria-label={`${label} key ${index + 1}`} value={key} placeholder={placeholderKey} onChange={(event) => updateRow(index, event.target.value, value)} />
            <input className="input" aria-label={`${label} value ${index + 1}`} value={String(value ?? '')} placeholder={placeholderValue} onChange={(event) => updateRow(index, key, event.target.value)} />
            <Button type="button" variant="danger" size="sm" onClick={() => removeRow(index)} aria-label={`Remove ${label} row ${index + 1}`}>Remove</Button>
          </div>
        ))}
        {!rows.length && <p className="text-xs text-slate-500">No {label.toLowerCase()} configured.</p>}
      </div>
    </div>
  );
}

function initialProvider(provider, connectorIds) {
  return {
    connector_id: provider?.connector_id || connectorIds[0] || '',
    display_name: provider?.display_name || '',
    description: provider?.description || '',
    capabilitiesText: jsonText(provider?.capabilities || {}),
    is_active: Boolean(provider?.is_active),
  };
}

function ProviderEditor({ provider, connectorIds, onClose, onSaved }) {
  const { toast } = useHub();
  const [form, setForm] = useState(() => initialProvider(provider, connectorIds));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const availableConnectorIds = provider?.connector_id && !connectorIds.includes(provider.connector_id)
    ? [...connectorIds, provider.connector_id]
    : connectorIds;

  const save = async (event) => {
    event.preventDefault();
    if (!form.connector_id || (!provider && !connectorIds.includes(form.connector_id))) {
      setError('Choose a registered connector.');
      return;
    }
    if (!form.display_name.trim()) {
      setError('Enter a display name.');
      return;
    }
    let capabilities;
    try {
      capabilities = parseObject(form.capabilitiesText, 'Capabilities');
      if (containsSensitiveKey(capabilities)) throw new Error('Capabilities cannot contain credentials or secret fields.');
    } catch (validationError) {
      setError(validationError.message);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        connector_id: form.connector_id,
        display_name: form.display_name.trim(),
        description: form.description.trim(),
        capabilities,
        is_active: form.is_active,
      };
      await (provider
        ? updateProviderDefinition(provider.id, payload)
        : createProviderDefinition(payload));
      toast(provider ? 'Provider configuration updated.' : 'Provider created.', 'success');
      await onSaved();
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={provider ? 'Edit provider' : 'Create provider'}
      onClose={onClose}
      footer={(
        <>
          <Button type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="provider-editor-form" variant="primary" loading={saving} disabled={saving || (!connectorIds.length && !provider)}>
            {provider ? 'Save provider' : 'Create provider'}
          </Button>
        </>
      )}
    >
      <form id="provider-editor-form" className="space-y-4" onSubmit={save} noValidate>
        <Field label="Registered connector">
          <select className="input" value={form.connector_id} onChange={(event) => setForm((value) => ({ ...value, connector_id: event.target.value }))} required>
            {availableConnectorIds.map((connectorId) => <option key={connectorId} value={connectorId}>{connectorId}{!connectorIds.includes(connectorId) ? ' (unregistered)' : ''}</option>)}
          </select>
        </Field>
        <Field label="Display name">
          <input className="input" value={form.display_name} maxLength={160} onChange={(event) => setForm((value) => ({ ...value, display_name: event.target.value }))} required />
        </Field>
        <Field label="Description">
          <textarea className="input min-h-20" value={form.description} onChange={(event) => setForm((value) => ({ ...value, description: event.target.value }))} />
        </Field>
        <Field label="Connector capabilities" hint="Non-secret JSON metadata; connector behavior is determined by the registered backend connector.">
          <textarea className="input min-h-28 font-mono text-xs" value={form.capabilitiesText} onChange={(event) => setForm((value) => ({ ...value, capabilitiesText: event.target.value }))} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={form.is_active} onChange={(event) => setForm((value) => ({ ...value, is_active: event.target.checked }))} />
          Provider active
        </label>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </form>
    </Modal>
  );
}

function operationForm(operation, applications) {
  const request = operation?.request_config || {};
  const response = operation?.response_config || {};
  const pagination = operation?.pagination_config || {};
  return {
    application: String(operation?.application ?? applications[0]?.backendId ?? ''),
    operation_key: operation?.operation_key || '',
    name: operation?.name || '',
    method: operation?.method || 'GET',
    endpoint_path: operation?.endpoint_path || '',
    is_active: Boolean(operation?.is_active),
    headers: request.headers || {},
    query: request.query || {},
    bodyText: Object.prototype.hasOwnProperty.call(request, 'body') ? jsonText(request.body) : '',
    data_path: response.data_path || '',
    items_path: response.items_path || pagination.data_path || '',
    record_id_path: response.record_id_path || '',
    expected_structure: (response.expected_structure || []).join('\n'),
    success_status_codes: (response.success_status_codes || []).join(', '),
    completion_path: response.completion_condition?.path || '',
    completion_equals: response.completion_condition?.equals == null ? '' : String(response.completion_condition.equals),
    pagination_strategy: operation?.pagination_strategy || 'NONE',
    page_parameter: pagination.page_parameter || 'page',
    page_size_parameter: pagination.page_size_parameter || 'page_size',
    initial_page: String(pagination.initial_page ?? 1),
    offset_parameter: pagination.offset_parameter || 'offset',
    initial_offset: String(pagination.initial_offset ?? 0),
    cursor_parameter: pagination.cursor_parameter || 'cursor',
    initial_cursor: pagination.initial_cursor || '',
    next_cursor_path: pagination.next_cursor_path || '',
    next_url_path: pagination.next_url_path || '',
    page_size: String(pagination.page_size ?? 100),
    max_pages: String(pagination.max_pages ?? 50),
    max_records: String(pagination.max_records ?? 5000),
    max_duration_ms: String(pagination.max_duration_ms ?? 30000),
  };
}

function OperationEditor({ operation, applications, onClose, onSaved }) {
  const { toast } = useHub();
  const [form, setForm] = useState(() => operationForm(operation, applications));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const save = async (event) => {
    event.preventDefault();
    if (!form.application || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.operation_key)) {
      setError('Select an application and enter a valid operation identifier (lowercase letters, digits, and hyphens).');
      return;
    }
    if (!form.name.trim() || !form.endpoint_path.trim()) {
      setError('Operation name and relative endpoint path are required.');
      return;
    }
    if (form.endpoint_path.startsWith('/') || form.endpoint_path.includes('\\') || /(^|\/)\.\.?($|\/)/.test(form.endpoint_path) || /^[a-z][a-z0-9+.-]*:/i.test(form.endpoint_path) || /[?#]/.test(form.endpoint_path)) {
      setError('Use a relative endpoint path without a host, query, fragment, or traversal segments.');
      return;
    }
    const pathTokens = [...form.endpoint_path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]);
    if (/[{}]/.test(form.endpoint_path.replace(/\{[A-Za-z_][A-Za-z0-9_]*\}/g, ''))) {
      setError('Path placeholders must use names such as {record_id}.');
      return;
    }
    let body;
    try {
      if (form.bodyText.trim()) body = parseJson(form.bodyText, 'Request body');
    } catch (validationError) {
      setError(validationError.message);
      return;
    }
    const requestConfig = {};
    if (Object.keys(form.headers).length) requestConfig.headers = form.headers;
    if (Object.keys(form.query).length) requestConfig.query = form.query;
    if (form.bodyText.trim()) requestConfig.body = body;
    if (containsSensitiveKey(requestConfig)) {
      setError('Request configuration cannot contain authentication headers, credentials, tokens, or secret fields.');
      return;
    }
    if (hasMalformedPlaceholder(requestConfig)) {
      setError('Dynamic values must use the {{input.field}} placeholder format.');
      return;
    }
    if (pathTokens.some((token) => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(token))) {
      setError('Path placeholder names must use letters, digits, and underscores.');
      return;
    }
    if (new Set(pathTokens).size !== pathTokens.length) {
      setError('A path placeholder may only appear once in an endpoint path.');
      return;
    }
    let paginationConfig = {};
    if (form.pagination_strategy !== 'NONE') {
      const pageSize = Number(form.page_size);
      const maxPages = Number(form.max_pages);
      const maxRecords = Number(form.max_records);
      const maxDuration = Number(form.max_duration_ms);
      if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000
        || !Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100
        || !Number.isInteger(maxRecords) || maxRecords < 1 || maxRecords > 10000
        || !Number.isInteger(maxDuration) || maxDuration < 1000 || maxDuration > 120000) {
        setError('Pagination limits are outside the supported safety bounds.');
        return;
      }
      paginationConfig = {
        enabled: true,
        page_size: pageSize,
        max_pages: maxPages,
        max_records: maxRecords,
        max_duration_ms: maxDuration,
        ...(form.items_path.trim() ? { data_path: form.items_path.trim() } : {}),
      };
      if (form.pagination_strategy === 'PAGE') {
        paginationConfig.page_parameter = form.page_parameter.trim();
        paginationConfig.page_size_parameter = form.page_size_parameter.trim();
        paginationConfig.initial_page = Number(form.initial_page);
        if (!Number.isInteger(paginationConfig.initial_page) || paginationConfig.initial_page < 0) {
          setError('Starting page must be a non-negative integer.');
          return;
        }
      } else if (form.pagination_strategy === 'OFFSET') {
        paginationConfig.offset_parameter = form.offset_parameter.trim();
        paginationConfig.page_size_parameter = form.page_size_parameter.trim();
        paginationConfig.initial_offset = Number(form.initial_offset);
        if (!Number.isInteger(paginationConfig.initial_offset) || paginationConfig.initial_offset < 0) {
          setError('Starting offset must be a non-negative integer.');
          return;
        }
      } else if (form.pagination_strategy === 'CURSOR') {
        paginationConfig.cursor_parameter = form.cursor_parameter.trim();
        paginationConfig.next_cursor_path = form.next_cursor_path.trim();
        if (form.initial_cursor) paginationConfig.initial_cursor = form.initial_cursor;
      } else if (form.pagination_strategy === 'LINK') {
        paginationConfig.next_url_path = form.next_url_path.trim();
      }
      if (Object.values(paginationConfig).some((value) => typeof value === 'number' && !Number.isFinite(value))) {
        setError('Pagination starting values must be valid numbers.');
        return;
      }
      if (form.method !== 'GET') {
        setError('Pagination is supported only for GET operations.');
        return;
      }
    }

    const responseConfig = {};
    if (form.data_path.trim()) responseConfig.data_path = form.data_path.trim();
    if (form.items_path.trim()) responseConfig.items_path = form.items_path.trim();
    if (form.record_id_path.trim()) responseConfig.record_id_path = form.record_id_path.trim();
    const expectedStructure = form.expected_structure.split(/\r?\n/).map((path) => path.trim()).filter(Boolean);
    if (expectedStructure.length) responseConfig.expected_structure = expectedStructure;
    if (form.success_status_codes.trim()) {
      const codes = form.success_status_codes.split(',').map((code) => Number(code.trim()));
      if (codes.some((code) => !Number.isInteger(code) || code < 200 || code > 299)) {
        setError('Expected success codes must be HTTP 2xx values separated by commas.');
        return;
      }
      responseConfig.success_status_codes = [...new Set(codes)];
    }
    if (form.completion_path.trim() || form.completion_equals.trim()) {
      if (!form.completion_path.trim() || !form.completion_equals.trim()) {
        setError('Completion conditions require both a response path and expected value.');
        return;
      }
      responseConfig.completion_condition = {
        path: form.completion_path.trim(),
        equals: form.completion_equals,
      };
    }
    if (containsSensitiveKey(responseConfig)) {
      setError('Response configuration cannot contain secret fields.');
      return;
    }

    const payload = {
      application: Number(form.application),
      operation_key: form.operation_key.trim(),
      name: form.name.trim(),
      method: form.method,
      endpoint_path: form.endpoint_path.trim(),
      is_active: form.is_active,
      request_config: requestConfig,
      response_config: responseConfig,
      pagination_strategy: form.pagination_strategy,
      pagination_config: paginationConfig,
    };
    setSaving(true);
    setError('');
    try {
      await (operation
        ? updateApiOperation(operation.id, payload)
        : createApiOperation(payload));
      toast(operation ? 'API operation updated.' : 'API operation created.', 'success');
      await onSaved();
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const showPageFields = form.pagination_strategy === 'PAGE';
  const showOffsetFields = form.pagination_strategy === 'OFFSET';
  const showCursorFields = form.pagination_strategy === 'CURSOR';
  const showLinkFields = form.pagination_strategy === 'LINK';
  const numericPagination = [
    ['page_size', 'Page size', 1, 1000],
    ['max_pages', 'Maximum pages', 1, 100],
    ['max_records', 'Maximum records', 1, 10000],
    ['max_duration_ms', 'Maximum duration (ms)', 1000, 120000],
  ];

  return (
    <Modal
      title={operation ? `Edit ${operation.name}` : 'Create API operation'}
      onClose={onClose}
      footer={(
        <>
          <Button type="button" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="operation-editor-form" variant="primary" loading={saving} disabled={saving}>
            {operation ? 'Save operation' : 'Create operation'}
          </Button>
        </>
      )}
    >
      <form id="operation-editor-form" className="space-y-5" onSubmit={save}>
        <section>
          <SectionTitle icon={Settings2} title="Operation details" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Application">
              <select className="input" value={form.application} onChange={(event) => update('application', event.target.value)} required>
                {applications.map((application) => <option key={application.backendId} value={application.backendId}>{application.name}</option>)}
              </select>
            </Field>
            <Field label="Operation identifier">
              <input className="input" value={form.operation_key} maxLength={120} onChange={(event) => update('operation_key', event.target.value)} placeholder="list-records" required />
            </Field>
            <Field label="Operation name">
              <input className="input" value={form.name} maxLength={160} onChange={(event) => update('name', event.target.value)} required />
            </Field>
            <Field label="HTTP method">
              <select className="input" value={form.method} onChange={(event) => update('method', event.target.value)}>
                {HTTP_METHODS.map((method) => <option key={method}>{method}</option>)}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Relative endpoint path" hint="Use {parameter_name} for path values and {{input.field}} for configured dynamic fields. Do not include a host or query string.">
                <input className="input font-mono" value={form.endpoint_path} maxLength={500} onChange={(event) => update('endpoint_path', event.target.value)} placeholder="v1/records/{record_id}" required />
              </Field>
            </div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.is_active} onChange={(event) => update('is_active', event.target.checked)} />
            Operation active
          </label>
          <p className="mt-2 text-xs text-slate-500">This operation model does not include resource-name or description fields.</p>
        </section>

        <section className="border-t border-slate-100 pt-4">
          <SectionTitle icon={Code2} title="Request configuration" description="Authentication headers and transport-managed headers are not configurable here." />
          <div className="space-y-4">
            <KeyValueEditor label="Custom request headers" entries={form.headers} onChange={(headers) => update('headers', headers)} placeholderKey="X-Trace-Id" placeholderValue="{{input.trace_id}}" />
            <KeyValueEditor label="Query parameters" entries={form.query} onChange={(query) => update('query', query)} placeholderKey="limit" placeholderValue="{{input.page_size}}" />
            <Field label="JSON request body" hint="Leave blank to use the operation input as the body for write methods. Dynamic placeholders use {{input.field}}.">
              <textarea className="input min-h-36 font-mono text-xs" value={form.bodyText} onChange={(event) => update('bodyText', event.target.value)} placeholder={'{\n  "record": "{{input.record}}"\n}'} />
            </Field>
          </div>
        </section>

        <section className="border-t border-slate-100 pt-4">
          <SectionTitle icon={Database} title="Response configuration" description="HTTP success, asynchronous acceptance, and observed business completion remain distinct." />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Response data path"><input className="input" value={form.data_path} onChange={(event) => update('data_path', event.target.value)} placeholder="data" /></Field>
            <Field label="Record collection path"><input className="input" value={form.items_path} onChange={(event) => update('items_path', event.target.value)} placeholder="data.items" /></Field>
            <Field label="External record identifier path"><input className="input" value={form.record_id_path} onChange={(event) => update('record_id_path', event.target.value)} placeholder="id" /></Field>
            <Field label="Expected HTTP success codes" hint="Optional comma-separated 2xx codes; empty accepts any HTTP 2xx.">
              <input className="input" value={form.success_status_codes} onChange={(event) => update('success_status_codes', event.target.value)} placeholder="200, 201" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Required response paths" hint="Optional; enter one dot-separated response path per line.">
                <textarea className="input min-h-20 font-mono text-xs" value={form.expected_structure} onChange={(event) => update('expected_structure', event.target.value)} placeholder={'data.id\nstatus'} />
              </Field>
            </div>
            <Field label="Completion response path"><input className="input" value={form.completion_path} onChange={(event) => update('completion_path', event.target.value)} placeholder="status" /></Field>
            <Field label="Completion expected value" hint="A matching value is reported as observed, not proof of final delivery.">
              <input className="input" value={form.completion_equals} onChange={(event) => update('completion_equals', event.target.value)} placeholder="completed" />
            </Field>
          </div>
        </section>

        <section className="border-t border-slate-100 pt-4">
          <SectionTitle icon={RefreshCw} title="Pagination configuration" description="Pagination is opt-in and restricted by the backend to GET operations." />
          <Field label="Pagination strategy">
            <select className="input" value={form.pagination_strategy} onChange={(event) => update('pagination_strategy', event.target.value)}>
              {PAGINATION_STRATEGIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          {form.pagination_strategy !== 'NONE' && (
            <div className="mt-3 space-y-3">
              {(showPageFields || showOffsetFields) && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {showPageFields && <Field label="Page parameter"><input className="input" value={form.page_parameter} onChange={(event) => update('page_parameter', event.target.value)} /></Field>}
                  {showOffsetFields && <Field label="Offset parameter"><input className="input" value={form.offset_parameter} onChange={(event) => update('offset_parameter', event.target.value)} /></Field>}
                  <Field label="Page size parameter"><input className="input" value={form.page_size_parameter} onChange={(event) => update('page_size_parameter', event.target.value)} /></Field>
                  {showPageFields && <Field label="Starting page"><input className="input" type="number" value={form.initial_page} onChange={(event) => update('initial_page', event.target.value)} /></Field>}
                  {showOffsetFields && <Field label="Starting offset"><input className="input" type="number" min="0" value={form.initial_offset} onChange={(event) => update('initial_offset', event.target.value)} /></Field>}
                </div>
              )}
              {showCursorFields && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Cursor parameter"><input className="input" value={form.cursor_parameter} onChange={(event) => update('cursor_parameter', event.target.value)} /></Field>
                  <Field label="Next cursor response path"><input className="input" value={form.next_cursor_path} onChange={(event) => update('next_cursor_path', event.target.value)} placeholder="meta.next_cursor" /></Field>
                  <Field label="Starting cursor (optional)"><input className="input" value={form.initial_cursor} onChange={(event) => update('initial_cursor', event.target.value)} /></Field>
                </div>
              )}
              {showLinkFields && <Field label="Next URL response path"><input className="input" value={form.next_url_path} onChange={(event) => update('next_url_path', event.target.value)} placeholder="links.next" /></Field>}
              <div className="grid gap-3 sm:grid-cols-2">
                {numericPagination.map(([key, label, min, max]) => (
                  <Field key={key} label={label} hint={`Allowed: ${min}–${max}.`}>
                    <input className="input" type="number" min={min} max={max} step="1" value={form[key]} onChange={(event) => update(key, event.target.value)} />
                  </Field>
                ))}
              </div>
              <p className="text-xs text-slate-500">Existing backend time, page, record, URL-safety, and aggregate response-size limits remain enforced.</p>
            </div>
          )}
        </section>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </form>
    </Modal>
  );
}

function ProviderList({ providers, applications, canManage, canDelete, connectorIds, associationBusy, onEdit, onDelete, onAssociate }) {
  return (
    <div className="space-y-3">
      {providers.map((provider) => {
        const associated = applications.filter((application) => application.providerDefinitionId === provider.id);
        return (
          <article key={provider.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-ink">{provider.display_name}</h3>
                  <Badge tone={provider.is_active ? 'green' : 'slate'} dot>{provider.is_active ? 'Active' : 'Inactive'}</Badge>
                </div>
                <p className="mt-1 text-xs font-mono text-slate-500">{provider.connector_id}</p>
                {provider.description && <p className="mt-2 text-sm text-slate-600">{provider.description}</p>}
                {!connectorIds.includes(provider.connector_id) && <p className="mt-2 text-xs text-amber-700">This connector is not currently registered for operation execution.</p>}
              </div>
              <div className="flex gap-2">
                {canManage && <Button size="sm" onClick={() => onEdit(provider)}>Edit</Button>}
                {canDelete && <Button size="sm" variant="danger" icon={Trash2} onClick={() => onDelete(provider)}>Delete</Button>}
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(220px,360px)] md:items-center">
              <div className="text-xs text-slate-500">
                {associated.length
                  ? `Associated application${associated.length === 1 ? '' : 's'}: ${associated.map((application) => application.name).join(', ')}`
                  : 'No registered application is associated.'}
              </div>
              {canManage && (
                <select
                  aria-label={`Associate application with ${provider.display_name}`}
                  className="input"
                  value=""
                  disabled={associationBusy}
                  onChange={(event) => event.target.value && onAssociate(provider, Number(event.target.value))}
                >
                  <option value="">Associate an application…</option>
                  {applications.map((application) => (
                    <option key={application.backendId} value={application.backendId}>{application.name}</option>
                  ))}
                </select>
              )}
            </div>
          </article>
        );
      })}
      {!providers.length && <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No provider records exist yet. Create a provider using a registered connector.</p>}
    </div>
  );
}

function OperationList({ operations, applications, canManage, canDelete, onEdit, onDelete, onPreview }) {
  return (
    <div className="space-y-3">
      {operations.map((operation) => {
        const application = applications.find((item) => item.backendId === operation.application);
        return (
          <article key={operation.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-ink">{operation.name}</h3>
                  <Badge tone={operation.is_active ? 'green' : 'slate'} dot>{operation.is_active ? 'Active' : 'Inactive'}</Badge>
                  <Badge tone={operation.method === 'GET' ? 'green' : 'blue'}>{operation.method}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">{application?.name || `Application #${operation.application}`} · <code>{operation.operation_key}</code></p>
                <code className="mt-2 block break-all text-xs text-slate-600">{operation.endpoint_path}</code>
                {operation.pagination_strategy !== 'NONE' && <p className="mt-2 text-xs text-slate-500">Pagination: {operation.pagination_strategy}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" icon={Code2} disabled={!canManage} onClick={() => onPreview(operation)}>Preview</Button>
                {canManage && <Button size="sm" onClick={() => onEdit(operation)}>Edit</Button>}
                {canDelete && <Button size="sm" variant="danger" icon={Trash2} onClick={() => onDelete(operation)}>Delete</Button>}
              </div>
            </div>
          </article>
        );
      })}
      {!operations.length && <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No API operation records exist yet.</p>}
    </div>
  );
}

function PreviewPanel({ operations, selectedId, setSelectedId, executionEnabled, canManage, applications, providers, connectorIds }) {
  const { toast } = useHub();
  const [inputText, setInputText] = useState('{}');
  const [pathText, setPathText] = useState('{}');
  const [queryText, setQueryText] = useState('{}');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const [confirmOperation, setConfirmOperation] = useState(null);
  const operation = operations.find((item) => String(item.id) === String(selectedId));
  const application = applications.find((item) => item.backendId === operation?.application);
  const provider = providers.find((item) => item.id === application?.providerDefinitionId);
  const writeOperation = operation && operation.method !== 'GET';
  const executable = Boolean(
    executionEnabled
    && canManage
    && operation?.is_active
    && application?.isActive
    && provider?.is_active
    && connectorIds.includes(provider.connector_id),
  );

  useEffect(() => {
    setResult(null);
    setError('');
    setInputText('{}');
    setPathText('{}');
    setQueryText('{}');
  }, [selectedId]);

  const requestData = () => ({
    input: parseObject(inputText, 'Sample input'),
    path_params: parseObject(pathText, 'Path parameters'),
    query_params: parseObject(queryText, 'Query parameters'),
  });

  const preview = async () => {
    if (!operation) return;
    setWorking(true);
    setError('');
    setResult(null);
    try {
      const response = await previewApiOperation(operation.id, requestData());
      setResult(response);
      toast('Operation preview generated without external network access.', 'success');
    } catch (previewError) {
      setError(previewError.message);
    } finally {
      setWorking(false);
    }
  };

  const execute = async () => {
    if (!operation || !executable) return;
    setWorking(true);
    setError('');
    setConfirmOperation(null);
    try {
      const response = await executeApiOperation(operation.id, {
        ...requestData(),
        confirm_write: writeOperation,
      });
      setResult(response);
      const status = response.execution_status;
      toast(
        `Operation ${status?.toLowerCase() || 'completed'}.`,
        status === 'FAILED' ? 'error' : status === 'BLOCKED' || status === 'ACCEPTED' ? 'info' : 'success',
      );
    } catch (executeError) {
      setError(executeError.message);
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(280px,.9fr)]">
      <Card className="card-pad">
        <SectionTitle icon={Code2} title="Non-network operation preview" description="Preview resolves the request configuration without acquiring credentials or contacting an external service." />
        <div className="space-y-3">
          <Field label="API operation">
            <select className="input" value={selectedId || ''} onChange={(event) => setSelectedId(event.target.value)}>
              <option value="">Select an operation…</option>
              {operations.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.method})</option>)}
            </select>
          </Field>
          <Field label="Sample input JSON">
            <textarea className="input min-h-24 font-mono text-xs" value={inputText} onChange={(event) => setInputText(event.target.value)} />
          </Field>
          <Field label="Path parameters JSON" hint="Provide exactly the placeholders declared in the endpoint path.">
            <textarea className="input min-h-20 font-mono text-xs" value={pathText} onChange={(event) => setPathText(event.target.value)} />
          </Field>
          <Field label="Runtime query parameters JSON">
            <textarea className="input min-h-20 font-mono text-xs" value={queryText} onChange={(event) => setQueryText(event.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={Code2} loading={working} disabled={!operation || working || !canManage} onClick={preview}>Preview request</Button>
            <Button
              icon={Activity}
              disabled={!executable || working}
              loading={working}
              onClick={() => (writeOperation ? setConfirmOperation(operation) : execute())}
            >
              Execute operation
            </Button>
          </div>
          {!executionEnabled && <p className="text-xs text-amber-700">External API execution is disabled by the backend feature flag.</p>}
          {!canManage && <p className="text-xs text-slate-500">Execution requires application-management permission.</p>}
          {operation && (!provider || !provider.is_active || !application?.isActive || !operation.is_active) && (
            <p className="text-xs text-amber-700">Execution requires the application, provider, and operation to be active.</p>
          )}
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        </div>
      </Card>
      <Card className="card-pad">
        <h3 className="text-sm font-semibold text-ink">Result</h3>
        {!result ? (
          <p className="mt-3 text-sm text-slate-500">Preview output and execution status will appear here. Preview does not make external requests.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {result.preview && <Badge tone="blue">PREVIEW · no external request sent</Badge>}
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-slate-500">Status</dt><dd className="mt-1 font-medium text-ink">{result.execution_status}</dd></div>
              <div><dt className="text-xs text-slate-500">HTTP status</dt><dd className="mt-1 text-ink">{result.http_status_code ?? 'Not sent'}</dd></div>
              <div><dt className="text-xs text-slate-500">Duration</dt><dd className="mt-1 text-ink">{result.execution_duration_ms} ms</dd></div>
              <div><dt className="text-xs text-slate-500">Business completion observed</dt><dd className="mt-1 text-ink">{result.business_completion_observed ? 'Yes' : 'No'}</dd></div>
            </dl>
            {result.request_preview && (
              <div>
                <p className="mb-1 text-xs font-medium text-slate-600">Resolved request (sensitive fields sanitized)</p>
                <pre className="max-h-80 overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-100">{JSON.stringify(result.request_preview, null, 2)}</pre>
              </div>
            )}
            {result.response_data !== null && result.response_data !== undefined && (
              <div>
                <p className="mb-1 text-xs font-medium text-slate-600">Authorized external response</p>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-3 text-xs text-slate-100">
                  {typeof result.response_data === 'string'
                    ? result.response_data
                    : JSON.stringify(result.response_data, null, 2)}
                </pre>
              </div>
            )}
            {result.error && <p className="text-sm text-rose-700">{result.error.message}</p>}
            <p className="text-xs text-slate-500">
              {result.execution_status === 'ACCEPTED'
                ? 'The external service accepted the request; business delivery is not confirmed.'
                : `Delivery confirmation: ${result.delivery_confirmation_state || 'UNCONFIRMED'}.`}
            </p>
          </div>
        )}
      </Card>

      {confirmOperation && (
        <Modal
          title="Confirm external write operation"
          onClose={() => setConfirmOperation(null)}
          footer={(
            <>
              <Button onClick={() => setConfirmOperation(null)}>Cancel</Button>
              <Button variant="primary" loading={working} disabled={working} onClick={execute}>Confirm and execute</Button>
            </>
          )}
        >
          <p className="text-sm text-slate-700">
            This will send a live <strong>{confirmOperation.method}</strong> request to the configured external API.
            Saving an operation never runs it. Continue only if the sample input and destination are correct.
          </p>
        </Modal>
      )}
    </div>
  );
}

export default function ApiConfigurationManager() {
  const { apps: contextApplications, toast } = useHub();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERM.APPLICATIONS_MANAGE);
  const canDelete = hasPermission(PERM.SETTINGS_MANAGE);
  const [section, setSection] = useState('providers');
  const [providers, setProviders] = useState([]);
  const [operations, setOperations] = useState([]);
  const [applications, setApplications] = useState(contextApplications);
  const [connectorIds, setConnectorIds] = useState([]);
  const [executionEnabled, setExecutionEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [capabilityError, setCapabilityError] = useState('');
  const [pageError, setPageError] = useState('');
  const [search, setSearch] = useState('');
  const [applicationFilter, setApplicationFilter] = useState('');
  const [providerEditor, setProviderEditor] = useState(null);
  const [operationEditor, setOperationEditor] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [associationBusy, setAssociationBusy] = useState(false);
  const [previewOperationId, setPreviewOperationId] = useState('');

  const refreshData = async () => {
    setLoading(true);
    setPageError('');
    const results = await Promise.allSettled([
      getProviderDefinitions(),
      getApiOperations(),
      fetchApplications(),
      getOperationConnectorCatalog(),
      getIntegrationRuntimeCapabilities(),
    ]);
    const errors = [];
    if (results[0].status === 'fulfilled') setProviders(listFrom(results[0].value));
    else errors.push(results[0].reason?.message || 'Providers could not be loaded.');
    if (results[1].status === 'fulfilled') setOperations(listFrom(results[1].value));
    else errors.push(results[1].reason?.message || 'API operations could not be loaded.');
    if (results[2].status === 'fulfilled') setApplications(results[2].value);
    else errors.push(results[2].reason?.message || 'Applications could not be loaded.');
    if (results[3].status === 'fulfilled') {
      const ids = results[3].value?.connector_ids;
      if (Array.isArray(ids) && ids.every((id) => typeof id === 'string')) setConnectorIds(ids);
      else errors.push('The registered connector catalog is invalid.');
    } else errors.push(results[3].reason?.message || 'Registered connectors could not be loaded.');
    if (results[4].status === 'fulfilled' && typeof results[4].value?.external_api_execution_enabled === 'boolean') {
      setExecutionEnabled(results[4].value.external_api_execution_enabled);
      setCapabilityError('');
    } else {
      setExecutionEnabled(false);
      setCapabilityError(results[4].status === 'rejected'
        ? results[4].reason?.message || 'Execution capability could not be checked.'
        : 'Execution capability response is invalid.');
    }
    setPageError(errors.join(' '));
    setLoading(false);
  };

  useEffect(() => {
    refreshData();
  }, []);

  useEffect(() => {
    setApplications(contextApplications);
  }, [contextApplications]);

  const visibleProviders = useMemo(() => providers.filter((provider) => (
    `${provider.display_name} ${provider.connector_id} ${provider.description || ''}`.toLowerCase().includes(search.toLowerCase())
  )), [providers, search]);
  const visibleOperations = useMemo(() => operations.filter((operation) => {
    const application = applications.find((item) => item.backendId === operation.application);
    return (!applicationFilter || String(operation.application) === applicationFilter)
      && `${operation.name} ${operation.operation_key} ${operation.endpoint_path} ${application?.name || ''}`.toLowerCase().includes(search.toLowerCase());
  }), [operations, applications, applicationFilter, search]);

  const associateApplication = async (provider, applicationId) => {
    setAssociationBusy(true);
    try {
      await updateApplication(applicationId, { provider_definition: provider.id });
      await refreshData();
      toast('Application association updated.', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setAssociationBusy(false);
    }
  };

  const removeConfiguration = async () => {
    if (!deleteTarget || deleteLoading) return;
    setDeleteLoading(true);
    try {
      if (deleteTarget.kind === 'provider') await deleteProviderDefinition(deleteTarget.record.id);
      else await deleteApiOperation(deleteTarget.record.id);
      toast(`${deleteTarget.kind === 'provider' ? 'Provider' : 'API operation'} deleted.`, 'success');
      setDeleteTarget(null);
      await refreshData();
    } catch (error) {
      toast(error.message, 'error');
      setDeleteTarget(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const choosePreview = (operation) => {
    setPreviewOperationId(String(operation.id));
    setSection('preview');
  };

  return (
    <div className="space-y-4">
      <Card className="card-pad">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">External API configuration</h2>
            <p className="mt-1 text-sm text-slate-500">Manage database-backed providers and REST operations. Configuration saves do not execute requests.</p>
          </div>
          <Badge tone={executionEnabled ? 'amber' : 'slate'} dot>{executionEnabled ? 'External execution enabled' : 'External execution disabled'}</Badge>
        </div>
        {(capabilityError || pageError) && (
          <div className="mt-3 space-y-1">
            {capabilityError && <p role="alert" className="text-xs text-amber-700">Execution remains disabled because the feature flag could not be confirmed: {capabilityError}</p>}
            {pageError && <p role="alert" className="text-xs text-rose-700">{pageError}</p>}
          </div>
        )}
      </Card>

      <Tabs
        label="External API configuration sections"
        value={section}
        onChange={setSection}
        tabs={[
          { value: 'providers', label: 'Providers' },
          { value: 'operations', label: 'API operations' },
          { value: 'preview', label: 'Preview & execution' },
        ]}
      />

      {section !== 'preview' && (
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput value={search} onChange={setSearch} placeholder={`Search ${section === 'providers' ? 'providers' : 'operations'}…`} className="min-w-[220px] flex-1" />
          {section === 'operations' && (
            <select className="input max-w-xs" aria-label="Filter operations by application" value={applicationFilter} onChange={(event) => setApplicationFilter(event.target.value)}>
              <option value="">All applications</option>
              {applications.map((application) => <option key={application.backendId} value={application.backendId}>{application.name}</option>)}
            </select>
          )}
          {section === 'providers' && canManage && <Button variant="primary" icon={Plus} onClick={() => setProviderEditor({})}>Create provider</Button>}
          {section === 'operations' && canManage && <Button variant="primary" icon={Plus} onClick={() => setOperationEditor({})}>Create operation</Button>}
        </div>
      )}

      {loading ? (
        <Card className="card-pad"><p className="py-8 text-center text-sm text-slate-500">Loading provider and operation records…</p></Card>
      ) : section === 'providers' ? (
        <Card className="card-pad">
          <CardHeader icon={KeyRound} title="Provider configuration" subtitle="Provider records and connector associations from the backend." right={<Badge tone="slate">{providers.length} providers</Badge>} />
          <ProviderList
            providers={visibleProviders}
            applications={applications}
            canManage={canManage}
            canDelete={canDelete}
            connectorIds={connectorIds}
            associationBusy={associationBusy}
            onEdit={setProviderEditor}
            onDelete={(record) => setDeleteTarget({ kind: 'provider', record })}
            onAssociate={associateApplication}
          />
        </Card>
      ) : section === 'operations' ? (
        <Card className="card-pad">
          <CardHeader icon={Settings2} title="API operations" subtitle="Create multiple operation definitions per registered application." right={<Badge tone="slate">{operations.length} operations</Badge>} />
          <OperationList
            operations={visibleOperations}
            applications={applications}
            canManage={canManage}
            canDelete={canDelete}
            onEdit={setOperationEditor}
            onDelete={(record) => setDeleteTarget({ kind: 'operation', record })}
            onPreview={choosePreview}
          />
        </Card>
      ) : (
        <PreviewPanel
          operations={operations}
          selectedId={previewOperationId}
          setSelectedId={setPreviewOperationId}
          executionEnabled={executionEnabled}
          canManage={canManage}
          applications={applications}
          providers={providers}
          connectorIds={connectorIds}
        />
      )}

      {providerEditor && (
        <ProviderEditor
          provider={providerEditor.id ? providerEditor : null}
          connectorIds={connectorIds}
          onClose={() => setProviderEditor(null)}
          onSaved={refreshData}
        />
      )}
      {operationEditor && (
        <OperationEditor
          operation={operationEditor.id ? operationEditor : null}
          applications={applications}
          onClose={() => setOperationEditor(null)}
          onSaved={refreshData}
        />
      )}
      {deleteTarget && (
        <Modal
          title={`Delete ${deleteTarget.kind === 'provider' ? 'provider' : 'API operation'}?`}
          onClose={() => setDeleteTarget(null)}
          footer={(
            <>
              <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
              <Button variant="danger" loading={deleteLoading} disabled={deleteLoading} onClick={removeConfiguration}>Delete</Button>
            </>
          )}
        >
          <p className="text-sm text-slate-600">
            {deleteTarget.kind === 'provider'
              ? 'The backend will prevent deletion while any application or event configuration references this provider.'
              : `Delete ${deleteTarget.record.name}? Existing event configuration references may prevent deletion.`}
          </p>
        </Modal>
      )}
    </div>
  );
}
