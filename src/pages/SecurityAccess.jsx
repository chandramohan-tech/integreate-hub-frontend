import { useCallback, useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { Button, Card, CardHeader, DataTable } from '../components/ui.jsx';
import { getPermissionCatalog, getRoleActivity, getRoles, listFrom } from '../services/hubService.js';

function activityTime(value) {
  return value ? new Date(value).toLocaleString() : 'Unavailable';
}

export default function SecurityAccess() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      getRoles(),
      getPermissionCatalog(),
      getRoleActivity(),
    ]);
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) {
      setError(failure.reason?.message || 'Unable to load role and activity data.');
    } else {
      setRoles(listFrom(results[0].value));
      setPermissions(listFrom(results[1].value));
      setActivity(listFrom(results[2].value));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const roleColumns = [
    { key: 'label', label: 'Permission', primary: true },
    ...roles.map((role) => ({
      key: role.key,
      label: role.name,
      align: 'center',
      render: (row) => role.permissions.includes(row.key) ? 'Allowed' : 'Not allowed',
    })),
  ];
  const roleRows = permissions.map((permission) => ({
    key: permission.key,
    label: permission.label,
  }));
  const activityRows = activity.map((entry) => ({
    ...entry,
    time_label: activityTime(entry.created_at),
    target_label: entry.target_user || '—',
    changes_label: JSON.stringify(entry.changes),
  }));
  const activityColumns = [
    { key: 'time_label', label: 'Time' },
    { key: 'actor', label: 'Changed by' },
    { key: 'target_label', label: 'Account' },
    { key: 'action', label: 'Action' },
    { key: 'changes_label', label: 'Changes', className: 'max-w-[360px] truncate' },
  ];

  return (
    <>
      <PageHeader
        title="Security & Access"
        description="Review the fixed application permission matrix and administrative activity."
        crumbs={[{ label: 'Security & Access' }]}
        actions={<Button onClick={refresh} disabled={loading}>Refresh</Button>}
      />
      {error && (
        <Card className="mb-4 card-pad">
          <p className="text-sm text-rose-700" role="alert">{error}</p>
        </Card>
      )}
      <Card className="mb-5">
        <CardHeader title="Application role permissions" />
        {loading
          ? <p className="p-6 text-center text-sm text-slate-500" role="status">Loading permissions…</p>
          : <DataTable columns={roleColumns} rows={roleRows} rowKey="key" minWidth={720} empty="No application permissions found." />}
        <p className="border-t px-5 py-3 text-xs text-slate-500" style={{ borderColor: 'var(--row-divider)' }}>
          These built-in roles are managed through Django permissions and cannot be edited from this screen.
        </p>
      </Card>
      <Card>
        <CardHeader title="Administrative activity" />
        {loading
          ? <p className="p-6 text-center text-sm text-slate-500">Loading activity…</p>
          : <DataTable columns={activityColumns} rows={activityRows} minWidth={800} empty="No administrative changes have been recorded." />}
      </Card>
    </>
  );
}
