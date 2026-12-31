import { useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { Button } from './ui.jsx';
import { testApplicationConnection } from '../services/applicationService.js';
import { useHub } from '../context/HubContext.jsx';

export default function ConnectionTest({ app, size = 'sm', className = '', buttonClassName = '' }) {
  const { refreshApplications, toast } = useHub();
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null);

  const testConnection = async () => {
    if (testing) return;
    setTesting(true);
    setResult(null);
    try {
      const payload = await testApplicationConnection(app.backendId);
      setResult(payload);
      await refreshApplications();
      toast(payload.message, payload.success ? 'success' : 'error');
    } catch (error) {
      const payload = { success: false, status: 'CONNECTION_FAILED', message: error.message };
      setResult(payload);
      await refreshApplications();
      toast(error.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const status = result?.status || app.backendStatus;
  const success = status === 'CONNECTED';
  const notConfigured = status === 'NOT_CONFIGURED';
  const message = result?.message
    || (notConfigured ? 'API base URL, test endpoint, and authentication details are required.' : app.lastTestResult)
    || (success ? 'Connected' : app.status);

  return (
    <div className={`inline-flex flex-col items-start ${className}`}>
      <Button size={size} variant="primary" icon={RefreshCw} loading={testing} disabled={testing} onClick={testConnection} aria-label={`Test connection for ${app.name}`} className={buttonClassName}>
        <span className="action-button-label">{testing ? 'Testing connection...' : 'Test Connection'}</span>
      </Button>
      <div aria-live="polite" className={`mt-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${success ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : notConfigured ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
        {success ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
        <span>
          {testing ? 'Testing connection...' : message}
          {success && app.lastTestAt ? ` · ${new Date(app.lastTestAt).toLocaleString()}` : ''}
        </span>
      </div>
    </div>
  );
}
