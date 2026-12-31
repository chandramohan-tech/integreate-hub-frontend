import { useEffect, useMemo, useState } from 'react';
import { useHub } from '../context/HubContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import { useAuth } from '../context/AuthContext.jsx';
import { saveApplicationConfiguration } from '../services/applicationService.js';
import { apiUrl } from '../services/apiUrl.js';
import { beginOAuthAuthorization } from '../services/hubService.js';
import { Button, Modal } from './ui.jsx';

const AUTH_TYPES = [
  ['NONE', 'No Authentication'],
  ['API_KEY', 'API Key'],
  ['BASIC', 'Basic Authentication'],
  ['BEARER', 'Bearer Token'],
  ['OAUTH2', 'OAuth 2.0'],
];

function localDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function createForm(app) {
  const authConfig = app.authConfig || {};
  const redirectUri = authConfig.redirect_uri
    || new URL(apiUrl('/api/integrations/oauth/callback/'), window.location.href).href;
  return {
    baseUrl: app.baseUrl || '',
    authType: app.authType || 'NONE',
    requestTimeoutMs: String(app.requestTimeoutMs ?? 5000),
    apiKey: '',
    clientId: '',
    clientSecret: '',
    accessToken: '',
    basicUsername: '',
    basicPassword: '',
    testEndpoint: app.testEndpoint || '',
    testMethod: app.testMethod || 'GET',
    apiKeyHeader: app.apiKeyHeader || 'X-API-Key',
    apiKeyPrefix: app.apiKeyPrefix || '',
    accessTokenExpiresAt: localDateTime(app.accessTokenExpiresAt),
    oauthGrantType: authConfig.grant_type || 'client_credentials',
    authorizationUrl: authConfig.authorization_url || '',
    tokenUrl: authConfig.token_url || '',
    redirectUri,
    oauthScopes: Array.isArray(authConfig.scopes) ? authConfig.scopes.join(', ') : '',
    tokenExpiryBufferSeconds: String(authConfig.token_expiry_buffer_seconds ?? 30),
    clientAuthMethod: authConfig.client_auth_method || 'client_secret_basic',
    isActive: app.isActive !== false,
  };
}

function validateUrl(value, { requireHttps = false } = {}) {
  try {
    const url = new URL(value);
    const localHttp = url.protocol === 'http:'
      && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(url.hostname);
    return ['http:', 'https:'].includes(url.protocol)
      && (!requireHttps || url.protocol === 'https:' || localHttp)
      && Boolean(url.hostname)
      && !url.username
      && !url.password
      && !url.search
      && !url.hash;
  } catch {
    return false;
  }
}

function validateForm(form, app) {
  const errors = {};
  if (!form.baseUrl.trim()) {
    errors.baseUrl = 'API base URL is required.';
  } else if (!validateUrl(form.baseUrl)) {
    errors.baseUrl = 'Enter an absolute HTTP or HTTPS URL without embedded credentials.';
  }

  const timeout = Number(form.requestTimeoutMs);
  if (!Number.isInteger(timeout) || timeout < 500 || timeout > 30000) {
    errors.requestTimeoutMs = 'Timeout must be between 500 and 30000 milliseconds.';
  }
  const present = app.credentialPresence || {};
  if (form.authType === 'API_KEY' && !form.apiKey && !present.api_key) {
    errors.apiKey = 'An API key is required.';
  }
  if (form.authType === 'BASIC' && ((!form.basicUsername && !present.basic_username) || (!form.basicPassword && !present.basic_password))) {
    errors.basicCredentials = 'A username and password are required.';
  }
  if (form.authType === 'BEARER' && !form.accessToken && !present.access_token) {
    errors.accessToken = 'A bearer token is required.';
  }
  if (form.authType === 'API_KEY' && !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(form.apiKeyHeader.trim())) {
    errors.apiKeyHeader = 'Enter a valid HTTP header name.';
  }
  if (form.authType === 'OAUTH2') {
    if (!['client_credentials', 'authorization_code'].includes(form.oauthGrantType)) {
      errors.oauthGrantType = 'Choose a supported OAuth grant.';
    }
    if (!validateUrl(form.tokenUrl, { requireHttps: true })) {
      errors.tokenUrl = 'Enter an absolute HTTPS token endpoint.';
    }
    if (form.oauthGrantType === 'authorization_code') {
      if (!validateUrl(form.authorizationUrl, { requireHttps: true })) {
        errors.authorizationUrl = 'Enter an absolute HTTPS authorization endpoint.';
      }
      if (!validateUrl(form.redirectUri, { requireHttps: true })) {
        errors.redirectUri = 'Enter the registered HTTPS callback URL.';
      }
    }
    if (!form.clientId && !present.client_id) errors.clientId = 'A client ID is required.';
    if (!form.clientSecret && !present.client_secret) errors.clientSecret = 'A client secret is required.';
    const scopes = form.oauthScopes.split(',').map((scope) => scope.trim()).filter(Boolean);
    if (new Set(scopes).size !== scopes.length || scopes.some((scope) => /\s/.test(scope))) {
      errors.oauthScopes = 'Enter unique scope names separated by commas.';
    }
    const expiryBuffer = Number(form.tokenExpiryBufferSeconds);
    if (!Number.isInteger(expiryBuffer) || expiryBuffer < 0 || expiryBuffer > 600) {
      errors.tokenExpiryBufferSeconds = 'Expiry buffer must be between 0 and 600 seconds.';
    }
  }
  return errors;
}

function buildConfiguration(form) {
  const configuration = {
    base_url: form.baseUrl.trim(),
    auth_type: form.authType,
    request_timeout_ms: Number(form.requestTimeoutMs),
    test_endpoint: form.testEndpoint.trim(),
    test_method: form.testMethod,
    api_key_header: form.apiKeyHeader.trim(),
    api_key_prefix: form.apiKeyPrefix,
    is_active: form.isActive,
  };
  if (form.apiKey) configuration.api_key = form.apiKey;
  if (form.clientId) configuration.client_id = form.clientId;
  if (form.clientSecret) configuration.client_secret = form.clientSecret;
  if (form.accessToken) configuration.access_token = form.accessToken;
  if (form.basicUsername) configuration.basic_username = form.basicUsername;
  if (form.basicPassword) configuration.basic_password = form.basicPassword;

  if (form.authType === 'OAUTH2') {
    configuration.auth_config = {
      grant_type: form.oauthGrantType,
      token_url: form.tokenUrl.trim(),
      scopes: form.oauthScopes.split(',').map((scope) => scope.trim()).filter(Boolean),
      token_expiry_buffer_seconds: Number(form.tokenExpiryBufferSeconds),
      client_auth_method: form.clientAuthMethod,
      ...(form.oauthGrantType === 'authorization_code' ? {
        authorization_url: form.authorizationUrl.trim(),
        redirect_uri: form.redirectUri.trim(),
      } : {}),
    };
  } else {
    configuration.auth_config = {};
  }
  if (form.authType === 'BEARER' && form.accessTokenExpiresAt) {
    configuration.access_token_expires_at = new Date(form.accessTokenExpiresAt).toISOString();
  }
  return configuration;
}

function Field({ id, label, error, children, hint }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function ConfigurationModal({ app, onClose }) {
  const { toast, refreshApplications } = useHub();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERM.APPLICATIONS_MANAGE);
  const [form, setForm] = useState(() => createForm(app));
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setForm(createForm(app));
    setSubmitError('');
  }, [app.id, app.backendId, app.baseUrl, app.authType, app.authConfig, app.requestTimeoutMs, app.credentialPresence, app.accessTokenExpiresAt]);

  const errors = useMemo(() => validateForm(form, app), [form, app]);
  const invalid = Object.keys(errors).length > 0;
  const dirty = JSON.stringify(form) !== JSON.stringify(createForm(app));

  const requestClose = () => {
    if (dirty) setConfirmClose(true);
    else onClose();
  };

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSubmitError('');
  };

  const persist = async () => {
    await saveApplicationConfiguration(app.backendId, buildConfiguration(form));
    const refreshed = await refreshApplications();
    if (!refreshed) throw new Error('Configuration was saved, but the application list could not be refreshed.');
  };

  const save = async () => {
    if (invalid || !dirty || saving || !canManage) return;
    setSaving(true);
    setSubmitError('');
    try {
      await persist();
      toast(`${app.name} configuration saved securely on the backend.`, 'success');
      onClose();
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const authorize = async () => {
    if (invalid || saving || !canManage) return;
    setSaving(true);
    setSubmitError('');
    try {
      if (dirty) await persist();
      const response = await beginOAuthAuthorization(app.backendId);
      const authorizationUrl = new URL(response.authorization_url);
      if (!['http:', 'https:'].includes(authorizationUrl.protocol) || authorizationUrl.username || authorizationUrl.password) {
        throw new Error('The backend returned an invalid authorization URL.');
      }
      window.location.assign(authorizationUrl.href);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const expiryBufferError = errors.tokenExpiryBufferSeconds;

  return (
    <>
      <Modal
        title={`Edit ${app.name} API configuration`}
        onClose={requestClose}
        footer={(
          <>
            <Button onClick={requestClose}>Cancel</Button>
            {form.authType === 'OAUTH2' && form.oauthGrantType === 'authorization_code' && (
              <Button variant="soft" loading={saving} disabled={invalid || saving || !canManage} onClick={authorize}>Authorize OAuth account</Button>
            )}
            <Button variant="primary" loading={saving} disabled={invalid || !dirty || saving || !canManage} onClick={save}>Save configuration</Button>
          </>
        )}
      >
        <div className="space-y-4">
          <Field id={`base-url-${app.id}`} label="API base URL" error={errors.baseUrl}>
            <input id={`base-url-${app.id}`} className="input" type="url" autoComplete="url" value={form.baseUrl} onChange={(e) => update('baseUrl', e.target.value)} aria-invalid={Boolean(errors.baseUrl)} />
          </Field>

          <Field id={`auth-type-${app.id}`} label="Authentication type">
            <select id={`auth-type-${app.id}`} className="input" value={form.authType} onChange={(e) => update('authType', e.target.value)}>
              {AUTH_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>

          {form.authType === 'API_KEY' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id={`api-key-header-${app.id}`} label="API key header" error={errors.apiKeyHeader}>
                  <input id={`api-key-header-${app.id}`} className="input" value={form.apiKeyHeader} onChange={(e) => update('apiKeyHeader', e.target.value)} />
                </Field>
                <Field id={`api-key-prefix-${app.id}`} label="Value prefix">
                  <input id={`api-key-prefix-${app.id}`} className="input" value={form.apiKeyPrefix} placeholder="Optional prefix" onChange={(e) => update('apiKeyPrefix', e.target.value)} />
                </Field>
              </div>
              <Field id={`api-key-${app.id}`} label="API key" error={errors.apiKey} hint={app.credentialPresence?.api_key ? 'Stored securely; leave blank to keep the current key.' : undefined}>
                <input id={`api-key-${app.id}`} className="input" type="password" autoComplete="new-password" value={form.apiKey} placeholder={app.credentialPresence?.api_key ? 'Stored securely' : 'Enter API key'} onChange={(e) => update('apiKey', e.target.value)} />
              </Field>
            </>
          )}

          {form.authType === 'BASIC' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id={`basic-username-${app.id}`} label="Username" error={errors.basicCredentials} hint={app.credentialPresence?.basic_username ? 'Stored securely; leave blank to keep current.' : undefined}>
                <input id={`basic-username-${app.id}`} className="input" type="password" autoComplete="new-password" value={form.basicUsername} onChange={(e) => update('basicUsername', e.target.value)} />
              </Field>
              <Field id={`basic-password-${app.id}`} label="Password" hint={app.credentialPresence?.basic_password ? 'Stored securely; leave blank to keep current.' : undefined}>
                <input id={`basic-password-${app.id}`} className="input" type="password" autoComplete="new-password" value={form.basicPassword} onChange={(e) => update('basicPassword', e.target.value)} />
              </Field>
            </div>
          )}

          {form.authType === 'BEARER' && (
            <>
              <Field id={`access-token-${app.id}`} label="Bearer token" error={errors.accessToken} hint={app.credentialPresence?.access_token ? 'Stored securely; leave blank to keep the current token.' : undefined}>
                <input id={`access-token-${app.id}`} className="input" type="password" autoComplete="new-password" value={form.accessToken} onChange={(e) => update('accessToken', e.target.value)} />
              </Field>
              <Field id={`token-expiry-${app.id}`} label="Token expiry (optional)">
                <input id={`token-expiry-${app.id}`} className="input" type="datetime-local" value={form.accessTokenExpiresAt} onChange={(e) => update('accessTokenExpiresAt', e.target.value)} />
              </Field>
            </>
          )}

          {form.authType === 'OAUTH2' && (
            <>
              <Field id={`oauth-grant-${app.id}`} label="OAuth 2.0 grant">
                <select id={`oauth-grant-${app.id}`} className="input" value={form.oauthGrantType} onChange={(e) => update('oauthGrantType', e.target.value)}>
                  <option value="client_credentials">Client Credentials</option>
                  <option value="authorization_code">Authorization Code with refresh token</option>
                </select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id={`oauth-client-id-${app.id}`} label="Client ID" error={errors.clientId} hint={app.credentialPresence?.client_id ? 'Stored securely; leave blank to keep current.' : undefined}>
                  <input id={`oauth-client-id-${app.id}`} className="input" type="password" autoComplete="new-password" value={form.clientId} onChange={(e) => update('clientId', e.target.value)} />
                </Field>
                <Field id={`oauth-client-secret-${app.id}`} label="Client secret" error={errors.clientSecret} hint={app.credentialPresence?.client_secret ? 'Stored securely; leave blank to keep current.' : undefined}>
                  <input id={`oauth-client-secret-${app.id}`} className="input" type="password" autoComplete="new-password" value={form.clientSecret} onChange={(e) => update('clientSecret', e.target.value)} />
                </Field>
              </div>
              {form.oauthGrantType === 'authorization_code' && (
                <>
                  <Field id={`oauth-authorization-url-${app.id}`} label="Authorization endpoint" error={errors.authorizationUrl}>
                    <input id={`oauth-authorization-url-${app.id}`} className="input" type="url" value={form.authorizationUrl} onChange={(e) => update('authorizationUrl', e.target.value)} />
                  </Field>
                  <Field id={`oauth-redirect-uri-${app.id}`} label="Registered callback URI" error={errors.redirectUri} hint="This must exactly match the callback registered with the OAuth provider.">
                    <input id={`oauth-redirect-uri-${app.id}`} className="input" type="url" value={form.redirectUri} onChange={(e) => update('redirectUri', e.target.value)} />
                  </Field>
                </>
              )}
              <Field id={`oauth-token-url-${app.id}`} label="Token endpoint" error={errors.tokenUrl}>
                <input id={`oauth-token-url-${app.id}`} className="input" type="url" value={form.tokenUrl} onChange={(e) => update('tokenUrl', e.target.value)} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id={`oauth-scopes-${app.id}`} label="OAuth scopes" error={errors.oauthScopes}>
                  <input id={`oauth-scopes-${app.id}`} className="input" value={form.oauthScopes} placeholder="read, records.write" onChange={(e) => update('oauthScopes', e.target.value)} />
                </Field>
                <Field id={`oauth-client-auth-${app.id}`} label="Client authentication method">
                  <select id={`oauth-client-auth-${app.id}`} className="input" value={form.clientAuthMethod} onChange={(e) => update('clientAuthMethod', e.target.value)}>
                    <option value="client_secret_basic">Client secret Basic</option>
                    <option value="client_secret_post">Client secret POST</option>
                  </select>
                </Field>
              </div>
              <Field id={`oauth-expiry-buffer-${app.id}`} label="Token expiry safety buffer (seconds)" error={expiryBufferError}>
                <input id={`oauth-expiry-buffer-${app.id}`} className="input" type="number" min="0" max="600" step="1" value={form.tokenExpiryBufferSeconds} onChange={(e) => update('tokenExpiryBufferSeconds', e.target.value)} />
              </Field>
            </>
          )}

          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <Field id={`test-endpoint-${app.id}`} label="Documented test endpoint">
              <input id={`test-endpoint-${app.id}`} className="input" value={form.testEndpoint} placeholder="Relative read-only endpoint" onChange={(e) => update('testEndpoint', e.target.value)} />
            </Field>
            <Field id={`test-method-${app.id}`} label="HTTP method">
              <select id={`test-method-${app.id}`} className="input" value={form.testMethod} onChange={(e) => update('testMethod', e.target.value)}>
                {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => <option key={method}>{method}</option>)}
              </select>
            </Field>
          </div>

          <Field id={`request-timeout-${app.id}`} label="Request timeout (milliseconds)" error={errors.requestTimeoutMs}>
            <input id={`request-timeout-${app.id}`} className="input" type="number" min="500" max="30000" step="1" value={form.requestTimeoutMs} onChange={(e) => update('requestTimeoutMs', e.target.value)} aria-invalid={Boolean(errors.requestTimeoutMs)} />
          </Field>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.isActive} onChange={(e) => update('isActive', e.target.checked)} />
            Configuration active
          </label>

          <p className="text-xs text-slate-500">Saving updates Django configuration only. No external application API is called. Secrets and tokens are never returned to the frontend.</p>
          {submitError && <p className="text-sm text-rose-700" role="alert">{submitError}</p>}
        </div>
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
          <p className="text-sm text-slate-600">Your configuration changes have not been saved.</p>
        </Modal>
      )}
    </>
  );
}
