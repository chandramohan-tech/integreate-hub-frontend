import { useSearchParams } from 'react-router-dom';
import { Database, KeyRound, UserRound, Webhook } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import { Badge, Card, CardHeader, Tabs } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useHub } from '../context/HubContext.jsx';

const TAB_OPTIONS = [
  { value: 'general', label: 'General' },
  { value: 'notifications', label: 'Notifications' },
  { value: 'profile', label: 'Profile' },
  { value: 'system', label: 'System' },
];

export default function Settings() {
  const { user } = useAuth();
  const { apps, monitoring, hubLoading, hubError, refreshHubData } = useHub();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('tab');
  const tab = TAB_OPTIONS.some((option) => option.value === requestedTab) ? requestedTab : 'general';
  const connectorsEnabled = monitoring?.external_connectors_enabled;

  return (
    <>
      <PageHeader title="Settings" description="Configuration currently available from Django." crumbs={[{ label: 'Settings' }]} />
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><button className="mt-2 text-sm text-blue-700" onClick={refreshHubData}>Retry loading</button></Card>}
      <div className="mb-5"><Tabs id="settings" label="Settings" value={tab} onChange={(value) => setParams({ tab: value })} tabs={TAB_OPTIONS} /></div>
      <Card className="card-pad max-w-3xl">
        <div key={tab} id="settings-panel" role="tabpanel" aria-labelledby={`settings-tab-${tab}`} tabIndex={0} data-no-reveal className="tab-panel space-y-4">
          {tab === 'general' && (
            <>
              <CardHeader icon={Database} title="Workspace configuration" />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Organization</div><div className="mt-1 text-sm font-medium text-ink">Not configured in Django</div></div>
                <div className="rounded-2xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Database</div><div className="mt-1 text-sm font-medium text-ink">{monitoring?.database ? (monitoring.database.available ? 'Available' : 'Unavailable') : 'Unavailable'}</div></div>
              </div>
              <p className="text-xs text-slate-500">Workspace preferences, language, timezone, and log-retention policies are not persisted by this installation.</p>
            </>
          )}
          {tab === 'notifications' && (
            <>
              <CardHeader icon={Webhook} title="Notifications" />
              <p className="text-sm text-slate-600">Email, push, Slack, and digest delivery are not configured. No notification preferences are being simulated.</p>
            </>
          )}
          {tab === 'profile' && (
            <>
              <CardHeader icon={UserRound} title="Django account" />
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4"><dt className="text-xs text-slate-500">Name</dt><dd className="mt-1 text-sm font-medium text-ink">{user?.name || 'Unavailable'}</dd></div>
                <div className="rounded-2xl bg-slate-50 p-4"><dt className="text-xs text-slate-500">Email</dt><dd className="mt-1 text-sm font-medium text-ink">{user?.email || 'Not set'}</dd></div>
                <div className="rounded-2xl bg-slate-50 p-4"><dt className="text-xs text-slate-500">Role</dt><dd className="mt-1 text-sm font-medium text-ink">{user?.role || 'Unavailable'}</dd></div>
                <div className="rounded-2xl bg-slate-50 p-4"><dt className="text-xs text-slate-500">Account</dt><dd className="mt-1 text-sm font-medium text-ink">Managed in Django</dd></div>
              </dl>
              <p className="text-xs text-slate-500">Profile editing and password changes are not exposed in the React application. Use Django Admin.</p>
            </>
          )}
          {tab === 'system' && (
            <>
              <CardHeader icon={KeyRound} title="Integration runtime" />
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
                <div><div className="text-sm font-medium text-ink">External application API calls</div><div className="text-xs text-slate-500">Disabled until vendor documentation and credentials are available.</div></div>
                <Badge tone={connectorsEnabled === false ? 'amber' : connectorsEnabled ? 'green' : 'slate'} dot>{connectorsEnabled === false ? 'Disabled' : connectorsEnabled ? 'Enabled by server configuration' : 'Unavailable'}</Badge>
              </div>
              <h2 className="pt-2 text-sm font-semibold text-ink">Application request timeouts</h2>
              {hubLoading ? <p className="text-sm text-slate-500">Loading configuration…</p> : apps.map((app) => (
                <div key={app.id} className="flex items-center justify-between border-t py-2 text-sm" style={{ borderColor: 'var(--row-divider)' }}>
                  <span className="text-slate-600">{app.name}</span>
                  <span className="font-medium text-ink">{app.requestTimeoutMs == null ? 'Not configured' : `${app.requestTimeoutMs} ms`}</span>
                </div>
              ))}
              <p className="text-xs text-slate-500">Retries can be queued for failed events. No worker or outbound delivery is currently active.</p>
            </>
          )}
        </div>
      </Card>
    </>
  );
}
