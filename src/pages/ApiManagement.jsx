import { useEffect, useState } from 'react';
import { Gauge } from 'lucide-react';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import ApiConfigurationManager from '../components/ApiConfigurationManager.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { Badge, Card, CardHeader, DataTable, Tabs } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useHub } from '../context/HubContext.jsx';
import usePagination from '../hooks/usePagination.js';

const M = { GET: 'green', POST: 'blue', PUT: 'amber' };

function InternalApiCatalog() {
  const { apiEndpoints: eps, hubLoading, hubError, refreshHubData } = useHub();
  const [sel, setSel] = useState(eps[0]?.id ?? null);
  useEffect(() => {
    if (!eps.some((endpoint) => endpoint.id === sel)) setSel(eps[0]?.id ?? null);
  }, [eps, sel]);
  const cur = eps.find((e) => e.id === sel);
  const pagination = usePagination(eps);
  const columns = [
    { key: 'method', label: 'Method', render: (r) => <Badge tone={M[r.method] || 'slate'}>{r.method}</Badge> },
    { key: 'path', label: 'Endpoint', primary: true, minWidth: 320, copyable: true, copyLabel: 'endpoint path', render: (r) => <code className="font-medium text-ink">{r.path}</code> },
    { key: 'authentication', label: 'Authentication', priority: 'low', className: 'text-slate-500' },
    { key: 'status', label: 'Route', render: (r) => <Badge tone="slate" dot>{r.status}</Badge> },
  ];
  return (
    <>
      {hubError && <Card className="mb-4 card-pad"><p role="alert" className="text-sm text-rose-700">{hubError}</p><button className="mt-2 text-sm text-blue-700" onClick={refreshHubData}>Retry loading</button></Card>}
      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2"><CardHeader icon={Gauge} title="API routes" right={<Badge tone="slate">Read-only catalog</Badge>} />
          <div data-no-reveal>
            <div className="px-2 pb-3">{hubLoading ? <p className="p-6 text-center text-sm text-slate-500">Loading API catalog…</p> : <DataTable key={pagination.page} className="pagination-rows-enter" columns={columns} rows={pagination.pageItems} empty="No API routes are available." />}</div>
            <Pagination pagination={pagination} />
          </div>
        </Card>
        <Card className="card-pad">
          <h2 className="text-[15px] font-semibold text-ink">Route details</h2>
          {cur ? (
            <>
              <code className="mt-1 block truncate text-xs text-slate-500">{cur.method} {cur.path}</code>
              <p className="mt-3 text-sm text-slate-600">{cur.description}</p>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-xs text-slate-500">Authentication</dt><dd className="mt-1 text-ink">{cur.authentication || 'Unavailable'}</dd></div>
                <div><dt className="text-xs text-slate-500">Latency</dt><dd className="mt-1 text-ink">{cur.latency == null ? 'Unavailable' : `${cur.latency} ms`}</dd></div>
                <div><dt className="text-xs text-slate-500">Rate limit</dt><dd className="mt-1 text-ink">{cur.rate == null ? 'Not configured' : `${cur.rate}/min`}</dd></div>
              </dl>
            </>
          ) : <p className="mt-3 text-sm text-slate-500">{hubLoading ? 'Loading routes…' : 'No route selected.'}</p>}
        </Card>
      </div>
    </>
  );
}

export default function ApiManagement() {
  const { hasPermission } = useAuth();
  const canViewExternalConfiguration = hasPermission(PERM.APPLICATIONS_VIEW)
    || hasPermission(PERM.APPLICATIONS_MANAGE);
  const [section, setSection] = useState(canViewExternalConfiguration ? 'external' : 'internal');
  const tabs = [
    ...(canViewExternalConfiguration ? [{ value: 'external', label: 'External API configuration' }] : []),
    { value: 'internal', label: 'Internal API catalog' },
  ];

  useEffect(() => {
    if (!tabs.some((tab) => tab.value === section)) setSection(tabs[0].value);
  }, [section, canViewExternalConfiguration]);

  return (
    <>
      <PageHeader title="API Management" description="Configure registered application APIs or inspect the internal Integration Hub API catalog." crumbs={[{ label: 'API Management' }]} />
      <Tabs label="API management sections" tabs={tabs} value={section} onChange={setSection} />
      <div className="mt-4">
        {section === 'external' && canViewExternalConfiguration
          ? <ApiConfigurationManager />
          : <InternalApiCatalog />}
      </div>
    </>
  );
}
