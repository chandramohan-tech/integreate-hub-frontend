import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, MoreHorizontal, Plug, RefreshCw, Settings2, Trash2, Unplug } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import ConfigurationModal from '../components/ConfigurationModal.jsx';
import ConnectionTest from '../components/ConnectionTest.jsx';
import DisconnectControl from '../components/DisconnectControl.jsx';
import SyncNowButton from '../components/SyncNowButton.jsx';
import { RetryButton } from '../components/FailedEvents.jsx';
import { Badge, Button, Card, CardHeader, CopyButton, DataTable, Menu, MenuItem, Modal, StatusBadge } from '../components/ui.jsx';
import { useHub } from '../context/HubContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import { deleteApplication, getApplicationDeletionImpact, getApplicationStatus } from '../services/applicationService.js';
import usePagination from '../hooks/usePagination.js';

export default function ApplicationDetails() {
  const { appId } = useParams();
  const nav = useNavigate();
  const { apps, appsLoading, hubLoading, appsError, refreshApplications, refreshHubData, failed, logs, toast } = useHub();
  const { hasPermission } = useAuth();
  const disconnectAction = useRef(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteImpact, setDeleteImpact] = useState(null);
  const [impactLoading, setImpactLoading] = useState(false);
  const [confirmationName, setConfirmationName] = useState('');
  const app = apps.find((a) => a.id === appId);
  const canDeleteApplication = hasPermission(PERM.SETTINGS_MANAGE);
  const applicationLogs = logs.filter((log) => log.source === app?.source);
  const appFailed = failed.filter((event) => event.source === app?.source);
  const logsPagination = usePagination(applicationLogs, { key: 'eventsPage', resetKey: appId });
  const failedPagination = usePagination(appFailed, { key: 'failedPage', resetKey: appId });

  const openDeleteModal = async () => {
    if (!app || deleting) return;
    setDeleteError('');
    setConfirmationName('');
    setDeleteImpact(null);
    setImpactLoading(true);
    setDeleteOpen(true);
    try {
      setDeleteImpact(await getApplicationDeletionImpact(app.backendId));
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setImpactLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!app || deleting || confirmationName !== app.name) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const response = await deleteApplication(app.backendId, confirmationName);
      const refreshed = await refreshHubData();
      const successMessage = response?.detail || `${app.name} was deleted.`;
      toast(
        refreshed ? successMessage : `${successMessage} Some dashboard data could not be refreshed.`,
        refreshed ? 'success' : 'error',
      );
      setDeleteOpen(false);
      nav('/applications', { replace: true });
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleting(false);
    }
  };

  if (appsLoading) {
    return <Card className="card-pad text-center text-sm text-slate-600" role="status">Loading applications…</Card>;
  }

  if (appsError) {
    return (
      <Card className="card-pad text-center" role="alert">
        <p className="text-sm text-rose-700">{appsError}</p>
        <Button size="sm" className="mt-3" onClick={refreshApplications}>Try again</Button>
      </Card>
    );
  }

  if (!app) {
    return (
      <Card className="card-pad text-center">
        <h1 className="text-xl font-semibold text-ink">Application not found</h1>
        <p className="mt-2 text-sm text-slate-500">The application “{appId}” does not exist.</p>
        <Link to="/applications" className="mt-4 inline-flex text-sm font-medium text-blue-600 hover:underline">Back to Applications</Link>
      </Card>
    );
  }

  const Icon = app.icon;
  const meta = getApplicationStatus(app);
  const index = apps.findIndex((a) => a.id === app.id);
  const previous = apps[(index - 1 + apps.length) % apps.length];
  const next = apps[(index + 1) % apps.length];
  const connected = app.connection === 'connected';

  return (
    <>
      <PageHeader title={app.name} description={`Connection details and activity for ${app.name}.`} crumbs={[{ label: 'Applications', to: '/applications' }, { label: app.name }]}
        titleAdornment={<span className="flex h-12 w-12 items-center justify-center rounded-2xl text-white" style={{ background: app.color }}><Icon size={24} /></span>}
        titleExtra={<Badge tone={meta.tone} dot>{meta.label}</Badge>}
        actions={
          <>
            <Button icon={ArrowLeft} onClick={() => nav('/applications')}>All applications</Button>
            <Button icon={ChevronLeft} aria-label={`Previous application: ${previous.name}`} onClick={() => nav(`/applications/${previous.id}`)} />
            <Button icon={ChevronRight} aria-label={`Next application: ${next.name}`} onClick={() => nav(`/applications/${next.id}`)} />
            <ConnectionTest app={app} size="md" className="application-details-test" buttonClassName="application-details-test-button" />
            <div className="application-details-inline-actions">
              <Button icon={Settings2} title="Edit application API configuration" onClick={() => setConfigOpen(true)}>Edit Configuration</Button>
              <DisconnectControl app={app} size="md" actionRef={disconnectAction} className="application-details-disconnect" />
              {canDeleteApplication && (
                <Button variant="danger" icon={Trash2} onClick={openDeleteModal}>Delete Application</Button>
              )}
            </div>
            <div className="application-details-more">
              <Menu trigger={<button type="button" className="application-details-more-trigger" aria-label={`More actions for ${app.name}`}><MoreHorizontal size={17} /><span>More</span></button>}>
                {(close) => (
                  <div className="row-actions-menu">
                    <MenuItem icon={RefreshCw} disabled title="Connection testing is unavailable until a real authentication provider and documented test endpoint are implemented.">Test Connection</MenuItem>
                    <MenuItem icon={Settings2} onClick={() => { close(); setConfigOpen(true); }}>Edit Configuration</MenuItem>
                    <MenuItem icon={connected ? Unplug : Plug} danger={connected} disabled={app.readOnly} onClick={() => { close(); disconnectAction.current?.(); }}>
                      {connected ? 'Disconnect' : 'Reconnect'}
                    </MenuItem>
                    {canDeleteApplication && (
                      <MenuItem icon={Trash2} danger onClick={() => {
                        close();
                        openDeleteModal();
                      }}>
                        Delete Application
                      </MenuItem>
                    )}
                  </div>
                )}
              </Menu>
            </div>
          </>
        } />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="card-pad">
          <CardHeader title="Status summary" />
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Application status</dt><dd className="mt-1 font-semibold text-ink">{meta.label}</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Observed API health</dt><dd className="mt-1 font-semibold text-ink">{app.observedHealth || 'Unavailable'}</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">DB status</dt><dd className="mt-1 font-semibold text-ink">Unavailable</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Uptime</dt><dd className="mt-1 font-semibold text-ink">Unavailable</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Measured latency</dt><dd className="mt-1 font-semibold text-ink">{app.observedLatencyMs == null ? 'Unavailable' : `${app.observedLatencyMs} ms`}</dd></div>
            <div className="col-span-2 rounded-2xl bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Last sync</dt>
              <dd className="mt-1 font-semibold text-ink">{app.lastSyncAt ? new Date(app.lastSyncAt).toLocaleString() : 'Unavailable'}</dd>
            </div>
          </dl>
          <SyncNowButton app={app} size="md" showLabel variant="soft" className="mt-4 w-full" />
        </Card>

        <Card className="card-pad">
          <CardHeader title="Connection details" />
          <dl className="mt-3 space-y-3 text-sm">
            {[
              ['Base URL', app.baseUrl || 'Not configured'],
              ['Application type', app.applicationTypeLabel],
              ['Authentication', app.authTypeLabel],
              ['Request timeout', app.requestTimeoutMs == null ? 'Not configured' : `${app.requestTimeoutMs}ms`],
              ['Description', app.description || 'Not provided'],
              ['Backend ID', app.backendId],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b pb-2 last:border-0" style={{ borderColor: 'var(--row-divider)' }}>
                <dt className="shrink-0 text-slate-500">{label}</dt>
                <dd className="min-w-0 flex-1 truncate text-right font-medium text-ink" title={value}>
                  {label === 'Base URL' && app.baseUrl ? (
                    <span className="flex min-w-0 items-center justify-end gap-1">
                      <span className="min-w-0 flex-1 truncate">{value}</span>
                      <CopyButton value={value} label={`${app.name} base URL`} />
                    </span>
                  ) : String(value)}
                </dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card>
          <CardHeader title="Events (last 24 hours)" subtitle={`Traffic originating from or routed to ${app.name}`} />
          <dl className="grid h-[260px] grid-cols-2 content-start gap-3 p-4 text-sm">
            {[
              ['Received / routed', app.metrics24h?.events_received],
              ['Processed', app.metrics24h?.processed],
              ['Failed', app.metrics24h?.failed],
              ['Pending', app.queueMetrics?.pending],
              ['Retryable', app.queueMetrics?.retryable],
              ['Manual reconciliation', app.queueMetrics?.manual_reconciliation],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="mt-1 font-semibold text-ink">{Number.isInteger(value) ? value : 'Unavailable'}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Recent activity" />
          <div data-no-reveal>
            <div className="px-2 pb-3">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading activity…</p> : <DataTable key={logsPagination.page} className="pagination-rows-enter" rows={logsPagination.pageItems} empty="No recent activity." columns={[
              { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' },
              { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
              { key: 'destination', label: 'Destination' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]} />}</div>
            <Pagination pagination={logsPagination} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Failed events" subtitle={`Failed events originating from ${app.source}`} />
          <div data-no-reveal>
            <div className="px-2 pb-3"><DataTable key={failedPagination.page} className="pagination-rows-enter" rows={failedPagination.pageItems} empty="No failed events for this application." columns={[
              { key: 'time', label: 'Time', priority: 'low', className: 'tabular-nums text-slate-500' },
              { key: 'type', label: 'Event Type', primary: true, className: 'font-medium text-ink' },
              { key: 'attempts', label: 'Attempts', render: (r) => `${r.attempts}/${r.max}` },
              { key: 'action', label: 'Action', render: (r) => <RetryButton event={r} /> },
            ]} /></div>
            <Pagination pagination={failedPagination} />
          </div>
        </Card>
      </div>

      {configOpen && <ConfigurationModal app={app} onClose={() => setConfigOpen(false)} />}
      {deleteOpen && (
        <Modal
          title={`Delete ${app.name}?`}
          onClose={() => { if (!deleting) { setDeleteOpen(false); setDeleteError(''); setDeleteImpact(null); setConfirmationName(''); } }}
          footer={(
            <>
              <Button onClick={() => { setDeleteOpen(false); setDeleteError(''); setDeleteImpact(null); setConfirmationName(''); }} disabled={deleting}>Cancel</Button>
              <Button
                variant="danger"
                loading={deleting}
                disabled={deleting || impactLoading || !deleteImpact?.deletion_allowed || confirmationName !== app.name}
                onClick={confirmDelete}
              >
                Delete Application
              </Button>
            </>
          )}
        >
          <div className="space-y-4 text-sm text-slate-600">
            <p>
              Permanently delete <strong>{app.name}</strong>? This cannot be undone.
              Credentials and application-owned configuration will be removed. Security audit records and integration logs are preserved without credentials or payloads.
            </p>
            {impactLoading && <p role="status">Loading deletion impact…</p>}
            {deleteImpact && (
              <>
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3">
                  {[
                    ['Application configuration', deleteImpact.impacted_records.application_configuration],
                    ['Credentials', deleteImpact.impacted_records.api_credentials],
                    ['OAuth sessions', deleteImpact.impacted_records.oauth_authorization_sessions],
                    ['API operations', deleteImpact.impacted_records.api_operations],
                    ['Entity mappings', deleteImpact.impacted_records.entity_mappings],
                    ['Webhook endpoints', deleteImpact.impacted_records.webhook_endpoints],
                    ['Event routes', deleteImpact.impacted_records.event_routes],
                    ['Integration events', deleteImpact.impacted_records.integration_events],
                    ['Synchronization runs', deleteImpact.impacted_records.synchronization_runs],
                    ['Data collections', deleteImpact.impacted_records.data_collections],
                    ['Centralized records', deleteImpact.impacted_records.centralized_data_records],
                    ['Synchronization schedules', deleteImpact.impacted_records.synchronization_schedules],
                    ['Ingestion jobs', deleteImpact.impacted_records.ingestion_jobs],
                    ['Pending ingestion jobs', deleteImpact.impacted_records.pending_ingestion_jobs],
                    ['Pending retries', deleteImpact.impacted_records.pending_retries],
                    ['Webhook ingestion associations', deleteImpact.impacted_records.webhook_ingestion_associations],
                  ].map(([label, count]) => (
                    <div key={label}><span className="text-xs text-slate-500">{label}</span><div className="font-semibold text-ink">{count}</div></div>
                  ))}
                </div>
                {deleteImpact.impacted_records.cancellation_policy && <p className="rounded-xl bg-slate-50 p-3 text-xs">{deleteImpact.impacted_records.cancellation_policy}</p>}
                {!deleteImpact.deletion_allowed && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700" role="alert">
                    Deletion is blocked:
                    <ul className="mt-1 list-disc pl-5">
                      {deleteImpact.blocking_dependencies.map((item) => <li key={item.label}>{item.label}: {item.count}</li>)}
                    </ul>
                  </div>
                )}
              </>
            )}
            <label className="block">
              <span className="mb-1 block font-medium text-ink">Type <strong>{app.name}</strong> to confirm</span>
              <input
                type="text"
                value={confirmationName}
                onChange={(event) => setConfirmationName(event.target.value)}
                className="w-full rounded-xl border px-3 py-2"
                disabled={deleting}
                autoComplete="off"
              />
            </label>
          </div>
          {deleteError && <p className="mt-3 text-sm text-rose-700" role="alert">{deleteError}</p>}
        </Modal>
      )}
    </>
  );
}
