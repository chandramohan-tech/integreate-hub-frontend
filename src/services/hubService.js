import { apiUrl } from './apiUrl.js';

const CSRF_ENDPOINT = '/api/csrf/';

function collectErrorMessages(value, field = '') {
  if (typeof value === 'string') {
    const prefix = field ? `${field.replaceAll('_', ' ')}: ` : '';
    return [`${prefix}${value}`];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectErrorMessages(item, field));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => (
      collectErrorMessages(item, field ? `${field}.${key}` : key)
    ));
  }
  return [];
}

async function readJson(response, label) {
  if (response.status === 204) return null;
  let payload;
  try {
    payload = await response.json();
  } catch {
    if (response.ok) throw new Error(`${label} returned invalid JSON.`);
  }
  if (!response.ok) {
    const detailMessages = collectErrorMessages(payload?.detail);
    const fieldMessages = (payload && typeof payload === 'object' && !Array.isArray(payload)
      ? Object.entries(payload)
      : [])
      .filter(([field]) => field !== 'detail')
      .flatMap(([field, value]) => collectErrorMessages(value, field));
    const message = [...detailMessages, ...fieldMessages].join(' ');
    throw new Error(message || `${label} failed (HTTP ${response.status}).`);
  }
  return payload;
}

async function csrfToken() {
  const response = await fetch(apiUrl(CSRF_ENDPOINT), {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await readJson(response, 'Django CSRF endpoint');
  if (typeof payload?.csrfToken !== 'string' || !payload.csrfToken) {
    throw new Error('Django did not return a CSRF token.');
  }
  return payload.csrfToken;
}

export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const options = { method, credentials: 'include', headers, signal };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    headers['X-CSRFToken'] = await csrfToken();
  }
  let response;
  try {
    response = await fetch(apiUrl(path), options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(`Unable to reach the Integration Hub API: ${error.message}`);
  }
  return readJson(response, path);
}

export function listFrom(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.results)) return payload.results;
  throw new Error('The Integration Hub API returned an invalid list.');
}

export const getEventDefinitions = () => apiRequest('/api/events/definitions/');
export const createEventDefinition = (data) => apiRequest('/api/events/definitions/', { method: 'POST', body: data });
export const updateEventDefinition = (id, data) => apiRequest(`/api/events/definitions/${id}/`, { method: 'PATCH', body: data });
export const startEventSynchronization = (id) => apiRequest(`/api/events/definitions/${id}/sync/`, { method: 'POST', body: {} });
export const getSynchronizationRuns = (definitionId) => apiRequest(
  `/api/events/synchronization-runs/${definitionId ? `?definition=${encodeURIComponent(definitionId)}` : ''}`,
);
export const getEvents = () => apiRequest('/api/events/events/');
export const retryEvent = (id) => apiRequest(`/api/events/events/${id}/retry/`, { method: 'POST', body: {} });
export const reconcileEvent = (id, outcome) => apiRequest(`/api/events/events/${id}/reconcile/`, {
  method: 'POST',
  body: { outcome },
});

export const getProviderDefinitions = () => apiRequest('/api/integrations/providers/');
export const getOperationConnectorCatalog = () => apiRequest('/api/integrations/operation-connectors/');
export const getIntegrationRuntimeCapabilities = () => apiRequest('/api/integrations/runtime-capabilities/');
export const createProviderDefinition = (data) => apiRequest('/api/integrations/providers/', { method: 'POST', body: data });
export const updateProviderDefinition = (id, data) => apiRequest(`/api/integrations/providers/${id}/`, { method: 'PATCH', body: data });
export const deleteProviderDefinition = (id) => apiRequest(`/api/integrations/providers/${id}/`, { method: 'DELETE' });

export const getApiOperations = () => apiRequest('/api/integrations/operations/');
export const createApiOperation = (data) => apiRequest('/api/integrations/operations/', { method: 'POST', body: data });
export const updateApiOperation = (id, data) => apiRequest(`/api/integrations/operations/${id}/`, { method: 'PATCH', body: data });
export const deleteApiOperation = (id) => apiRequest(`/api/integrations/operations/${id}/`, { method: 'DELETE' });
export const executeApiOperation = (id, data = {}) => apiRequest(`/api/integrations/operations/${id}/execute/`, { method: 'POST', body: data });
export const previewApiOperation = (id, data = {}) => executeApiOperation(id, { ...data, dry_run: true });
export const beginOAuthAuthorization = (applicationId) => apiRequest(
  `/api/integrations/applications/${applicationId}/oauth/authorize/`,
  { method: 'POST', body: {} },
);

export const getWebhooks = () => apiRequest('/api/webhooks/endpoints/');
export const getWebhookDeliveries = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) search.set(key, value);
  });
  const suffix = search.toString() ? `?${search.toString()}` : '';
  return apiRequest(`/api/webhooks/deliveries/${suffix}`);
};
export const getWebhookDeliverySummary = (endpointId) => apiRequest(`/api/webhooks/deliveries/summary/${endpointId ? `?endpoint_id=${endpointId}` : ''}`);
export const createWebhook = (data) => apiRequest('/api/webhooks/endpoints/', { method: 'POST', body: data });
export const updateWebhook = (id, data) => apiRequest(`/api/webhooks/endpoints/${id}/`, { method: 'PATCH', body: data });
export const deleteWebhook = (id) => apiRequest(`/api/webhooks/endpoints/${id}/`, { method: 'DELETE' });
export const testWebhook = (id) => apiRequest(`/api/webhooks/endpoints/${id}/test/`, { method: 'POST', body: {} });

export const getMappings = () => apiRequest('/api/events/mappings/');
export const createMapping = (data) => apiRequest('/api/events/mappings/', { method: 'POST', body: data });
export const updateMapping = (id, data) => apiRequest(`/api/events/mappings/${id}/`, { method: 'PATCH', body: data });
export const deleteMapping = (id) => apiRequest(`/api/events/mappings/${id}/`, { method: 'DELETE' });
export const previewMapping = (id, payload) => apiRequest(`/api/events/mappings/${id}/preview/`, {
  method: 'POST',
  body: { payload },
});

export const getLogs = () => apiRequest('/api/monitoring/logs/');
export const getMonitoringSummary = () => apiRequest('/api/monitoring/summary/');
export const getApiCatalog = () => apiRequest('/api/monitoring/api-catalog/');
export const getUsers = () => apiRequest('/api/auth/users/');
export const createUser = (data) => apiRequest('/api/auth/users/', { method: 'POST', body: data });
export const updateUserAccess = (id, data) => apiRequest(`/api/auth/users/${id}/`, { method: 'PATCH', body: data });
export const activateUser = (id) => apiRequest(`/api/auth/users/${id}/activate/`, { method: 'POST', body: {} });
export const deactivateUser = (id) => apiRequest(`/api/auth/users/${id}/deactivate/`, { method: 'POST', body: {} });
export const getRoles = () => apiRequest('/api/auth/roles/');
export const getPermissionCatalog = () => apiRequest('/api/auth/permissions/');
export const getRoleActivity = () => apiRequest('/api/auth/activity/');
