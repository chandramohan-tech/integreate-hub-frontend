import { useMemo, useState } from 'react';
import { useHub } from '../context/HubContext.jsx';
import { createApplication, updateApplication } from '../services/applicationService.js';
import { Button, Modal } from './ui.jsx';

const APPLICATION_TYPES = [
  ['HRM', 'HRM'],
  ['CRM', 'CRM'],
  ['PROJECT', 'Project Management'],
  ['DIALER', 'Dialer'],
  ['CUSTOM', 'Custom'],
];

const AUTH_TYPES = [
  ['API_KEY', 'API Key'],
  ['BEARER', 'Bearer Token'],
  ['OAUTH2', 'OAuth2'],
];

function createForm(app) {
  return {
    name: app?.name || '',
    applicationType: app?.applicationType || 'CUSTOM',
    baseUrl: app?.baseUrl || '',
    authType: app?.authType || 'API_KEY',
    apiKey: '',
    clientId: '',
    clientSecret: '',
    accessToken: '',
    refreshToken: '',
    description: app?.description || '',
  };
}

function validateForm(form, app) {
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Application name is required.';
  else if (name.length > 100) errors.name = 'Application name must be 100 characters or fewer.';

  if (!form.baseUrl.trim()) {
    errors.baseUrl = 'API base URL is required.';
  } else {
    try {
      const url = new URL(form.baseUrl);
      if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) {
        errors.baseUrl = 'Enter an absolute HTTP or HTTPS URL without embedded credentials.';
      }
    } catch {
      errors.baseUrl = 'Enter an absolute HTTP or HTTPS URL.';
    }
  }

  const required = {
    API_KEY: ['apiKey'],
    BEARER: ['accessToken'],
    OAUTH2: ['clientId', 'clientSecret'],
  }[form.authType] || [];
  const credentialPresence = app?.credentialPresence || {};
  const credentialKeys = {
    apiKey: 'api_key',
    clientId: 'client_id',
    clientSecret: 'client_secret',
    accessToken: 'access_token',
  };
  const missing = required.filter((key) => (
    !form[key].trim() && !credentialPresence[credentialKeys[key]]
  ));
  if (missing.length) errors.credentials = 'Enter the credentials required for this authentication method.';
  return errors;
}

export default function ApplicationRegistrationModal({ app = null, onClose }) {
  const { toast, refreshApplications } = useHub();
  const [form, setForm] = useState(() => createForm(app));
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);
  const initialForm = useMemo(() => createForm(app), [app]);
  const errors = validateForm(form, app);
  const invalid = Object.values(errors).some(Boolean);
  const dirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSubmitError('');
  };

  const requestClose = () => {
    if (dirty) setConfirmClose(true);
    else onClose();
  };

  const save = async (event) => {
    event.preventDefault();
    if (invalid || !dirty || saving) return;
    setSaving(true);
    setSubmitError('');

    const application = {
      name: form.name.trim(),
      application_type: form.applicationType,
      base_url: form.baseUrl.trim(),
      auth_type: form.authType,
      description: form.description.trim(),
    };
    const credentialKeys = {
      apiKey: 'api_key',
      clientId: 'client_id',
      clientSecret: 'client_secret',
      accessToken: 'access_token',
      refreshToken: 'refresh_token',
    };
    Object.entries(credentialKeys).forEach(([formKey, apiKey]) => {
      if (form[formKey]) application[apiKey] = form[formKey];
    });

    try {
      if (app) await updateApplication(app.backendId, application);
      else await createApplication(application);
      const refreshed = await refreshApplications();
      if (!refreshed) {
        toast('Application was saved, but the application list could not be refreshed.', 'error');
        onClose();
        return;
      }
      toast(app ? `${application.name} details updated.` : `${application.name} registered.`, 'success');
      onClose();
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const credentialInput = (key, apiKey, label, placeholder) => (
    <div key={key}>
      <label className="label" htmlFor={`application-${key}`}>{label}</label>
      <input
        id={`application-${key}`}
        className="input"
        type={key === 'clientId' ? 'text' : 'password'}
        autoComplete={key === 'clientId' ? 'off' : 'new-password'}
        value={form[key]}
        placeholder={app?.credentialPresence?.[apiKey] ? 'Stored securely; leave blank to keep current' : placeholder}
        onChange={(event) => update(key, event.target.value)}
      />
    </div>
  );

  return (
    <>
      <Modal
        title={app ? `Edit ${app.name}` : 'Add Application'}
        onClose={requestClose}
        footer={(
          <>
            <Button onClick={requestClose} disabled={saving}>Cancel</Button>
            <Button
              type="submit"
              form="application-registration-form"
              variant="primary"
              loading={saving}
              disabled={invalid || !dirty || saving}
            >
              {app ? 'Save details' : 'Add Application'}
            </Button>
          </>
        )}
      >
        <form id="application-registration-form" className="space-y-4" onSubmit={save} noValidate>
          <div>
            <label className="label" htmlFor="application-name">Application name</label>
            <input id="application-name" className="input" maxLength={100} value={form.name} onChange={(event) => update('name', event.target.value)} aria-invalid={Boolean(errors.name)} />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
          </div>

          <div>
            <label className="label" htmlFor="application-type">Application type</label>
            <select id="application-type" className="input" value={form.applicationType} onChange={(event) => update('applicationType', event.target.value)}>
              {APPLICATION_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="application-base-url">API Base URL</label>
            <input id="application-base-url" className="input" type="url" autoComplete="url" value={form.baseUrl} onChange={(event) => update('baseUrl', event.target.value)} aria-invalid={Boolean(errors.baseUrl)} />
            {errors.baseUrl && <p className="mt-1 text-xs text-rose-600">{errors.baseUrl}</p>}
          </div>

          <div>
            <label className="label" htmlFor="application-auth-type">Authentication method</label>
            <select id="application-auth-type" className="input" value={form.authType} onChange={(event) => update('authType', event.target.value)}>
              {AUTH_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>

          {form.authType === 'API_KEY' && credentialInput('apiKey', 'api_key', 'API Key', 'Enter API key')}
          {form.authType === 'BEARER' && credentialInput('accessToken', 'access_token', 'Bearer Token', 'Enter access token')}
          {form.authType === 'OAUTH2' && (
            <>
              {credentialInput('clientId', 'client_id', 'Client ID', 'Enter client ID')}
              {credentialInput('clientSecret', 'client_secret', 'Client Secret', 'Enter client secret')}
              {credentialInput('accessToken', 'access_token', 'Access Token (optional)', 'Enter access token')}
              {credentialInput('refreshToken', 'refresh_token', 'Refresh Token (optional)', 'Enter refresh token')}
            </>
          )}
          {errors.credentials && <p className="-mt-2 text-xs text-rose-600">{errors.credentials}</p>}

          <div>
            <label className="label" htmlFor="application-description">Description</label>
            <textarea id="application-description" className="input min-h-20" rows={3} value={form.description} onChange={(event) => update('description', event.target.value)} />
          </div>

          <p className="text-xs text-slate-500">Credentials are encrypted by Django before storage and are never returned by the API. Registration saves configuration only; it does not call the external application.</p>
          {submitError && <p className="text-sm text-rose-700" role="alert">{submitError}</p>}
        </form>
      </Modal>

      {confirmClose && (
        <Modal
          title="Discard unsaved changes?"
          onClose={() => setConfirmClose(false)}
          footer={(
            <>
              <Button onClick={() => setConfirmClose(false)}>Keep editing</Button>
              <Button variant="danger" onClick={() => { setConfirmClose(false); onClose(); }}>Discard</Button>
            </>
          )}
        >
          <p className="text-sm text-slate-600">Your application details have not been saved.</p>
        </Modal>
      )}
    </>
  );
}
