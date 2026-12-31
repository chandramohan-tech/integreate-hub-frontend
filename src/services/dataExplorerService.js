import { apiUrl } from './apiUrl.js';

const CSRF_ENDPOINT = '/api/csrf/';
const BASE = '/api/data-explorer/';

async function csrfToken() {
  const response = await fetch(apiUrl(CSRF_ENDPOINT), {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('Unable to obtain a CSRF token from Django.');
  const payload = await response.json();
  if (!payload?.csrfToken) throw new Error('Django did not return a CSRF token.');
  return payload.csrfToken;
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  let csrf;
  if (method !== 'GET') {
    csrf = await csrfToken();
    headers['X-CSRFToken'] = csrf;
  }
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(apiUrl(path), {
    method,
    credentials: 'include',
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let payload = null;
  if (response.status !== 204) {
    try { payload = await response.json(); } catch {}
  }
  if (!response.ok) {
    const detail = payload?.detail;
    throw new Error(typeof detail === 'string' ? detail : `Data Explorer request failed (HTTP ${response.status}).`);
  }
  return payload;
}

export const listCollections = () => request(`${BASE}collections/`);
export const getCollection = (id) => request(`${BASE}collections/${id}/`);
export const createCollection = (body) => request(`${BASE}collections/`, { method: 'POST', body });
export const updateCollection = (id, body) => request(`${BASE}collections/${id}/`, { method: 'PATCH', body });
export const deleteCollection = (id, confirmationName) => request(`${BASE}collections/${id}/`, {
  method: 'DELETE',
  body: { confirmation_name: confirmationName },
});
export const getCollectionDeletionImpact = (id) => request(`${BASE}collections/${id}/deletion-impact/`);
export const previewCollection = (id) => request(`${BASE}collections/${id}/preview/`, { method: 'POST', body: {} });
export const ingestCollection = (id, background = false) => request(`${BASE}collections/${id}/ingest/`, { method: 'POST', body: { background } });
export const getCollectionRecords = (id, params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) search.set(key, value);
  });
  const suffix = search.toString() ? `?${search.toString()}` : '';
  return request(`${BASE}collections/${id}/records/${suffix}`);
};
export const getIngestionRuns = () => request(`${BASE}ingestion-runs/`);
export const listSchedules = () => request(`${BASE}schedules/`);
export const createSchedule = (body) => request(`${BASE}schedules/`, { method: 'POST', body });
export const updateSchedule = (id, body) => request(`${BASE}schedules/${id}/`, { method: 'PATCH', body });
export const enableSchedule = (id) => request(`${BASE}schedules/${id}/enable/`, { method: 'POST', body: {} });
export const disableSchedule = (id) => request(`${BASE}schedules/${id}/disable/`, { method: 'POST', body: {} });
export const runScheduleNow = (id) => request(`${BASE}schedules/${id}/run-now/`, { method: 'POST', body: {} });
export const getIngestionJobs = () => request(`${BASE}jobs/`);
export const retryIngestionJob = (id) => request(`${BASE}jobs/${id}/retry/`, { method: 'POST', body: {} });
export const cancelIngestionJob = (id) => request(`${BASE}jobs/${id}/cancel/`, { method: 'POST', body: {} });
export const getRecordDetail = (id) => request(`${BASE}records/${id}/`);
export const getRetentionPreview = (id) => request(`${BASE}collections/${id}/retention-preview/`, { method: 'POST', body: {} });
export const executeRetention = (id) => request(`${BASE}collections/${id}/retention-execute/`, { method: 'POST', body: {} });
export const getSummary = () => request(`${BASE}summary/`);
