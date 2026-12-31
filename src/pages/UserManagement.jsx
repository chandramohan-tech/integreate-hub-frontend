import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, UserPlus } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EntityFormModal,
  SearchInput,
  Select,
} from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useHub } from '../context/HubContext.jsx';
import { APPLICATION_PERMISSIONS as PERM } from '../constants/permissions.js';
import {
  activateUser,
  createUser,
  deactivateUser,
  getUsers,
  getRoles,
  listFrom,
  updateUserAccess,
} from '../services/hubService.js';

const CREATE_FIELDS = [
  { key: 'username', label: 'Username', required: true },
  { key: 'first_name', label: 'First name' },
  { key: 'last_name', label: 'Last name' },
  { key: 'email', label: 'Email', type: 'email', required: true },
  {
    key: 'password',
    label: 'Initial password',
    type: 'password',
    required: true,
    validate: (value) => value && value.length < 8 ? 'Use at least 8 characters.' : '',
  },
];

function createdLabel(value) {
  return value ? new Date(value).toLocaleDateString() : 'Unavailable';
}

export default function UserManagement() {
  const { hasPermission } = useAuth();
  const { toast } = useHub();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editingUser, setEditingUser] = useState(null);
  const [creating, setCreating] = useState(false);
  const [statusTarget, setStatusTarget] = useState(null);

  const refreshUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [userResponse, roleResponse] = await Promise.all([getUsers(), getRoles()]);
      setUsers(listFrom(userResponse));
      setRoles(listFrom(roleResponse));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUsers();
  }, [refreshUsers]);

  const superAdminKey = roles.find((role) => role.permissions.includes(PERM.USERS_MANAGE))?.key;
  const applicationAdminRole = roles.find(
    (role) => role.permissions.includes(PERM.APPLICATIONS_MANAGE) && !role.permissions.includes(PERM.USERS_MANAGE),
  );
  const createAdminTitle = applicationAdminRole ? `Create ${applicationAdminRole.name}` : 'Create Admin';
  const activeSuperAdmins = useMemo(
    () => users.filter((user) => user.role_key === superAdminKey && user.active).length,
    [users, superAdminKey],
  );
  const roleOptions = roles.map((role) => ({ value: role.key, label: role.name }));
  const editFields = [
    { key: 'first_name', label: 'First name' },
    { key: 'last_name', label: 'Last name' },
    { key: 'email', label: 'Email', type: 'email', required: true },
    { key: 'role', label: 'Application role', type: 'select', options: roleOptions },
  ];
  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch = !query || `${user.name} ${user.username} ${user.email}`.toLowerCase().includes(query);
      const matchesRole = !roleFilter || user.role_key === roleFilter;
      const matchesStatus = !statusFilter || String(user.active) === statusFilter;
      return matchesSearch && matchesRole && matchesStatus;
    }).map((user) => ({
      ...user,
      createdLabel: createdLabel(user.created_at),
      statusLabel: user.active ? 'Active' : 'Inactive',
    }));
  }, [users, search, roleFilter, statusFilter]);

  const saveCreate = async (values) => {
    if (!hasPermission(PERM.USERS_MANAGE)) return false;
    await createUser(values);
    await refreshUsers();
    return true;
  };

  const saveEdit = async (values) => {
    if (!hasPermission(PERM.USERS_MANAGE) || !editingUser) return false;
    await updateUserAccess(editingUser.id, values);
    await refreshUsers();
    return true;
  };

  const changeStatus = async () => {
    if (!statusTarget || !hasPermission(PERM.USERS_MANAGE)) return;
    try {
      if (statusTarget.active) await deactivateUser(statusTarget.id);
      else await activateUser(statusTarget.id);
      await refreshUsers();
      toast(`Account ${statusTarget.active ? 'deactivated' : 'activated'}`);
    } catch (requestError) {
      toast(requestError.message, 'error');
    } finally {
      setStatusTarget(null);
    }
  };

  const columns = [
    { key: 'name', label: 'Name', primary: true, render: (row) => (
      <div>
        <div className="font-medium text-ink">{row.name}</div>
        <div className="text-xs text-slate-500">{row.username}</div>
      </div>
    ) },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role' },
    { key: 'statusLabel', label: 'Account status', render: (row) => (
      <span className={row.active ? 'text-emerald-700' : 'text-slate-500'}>{row.statusLabel}</span>
    ) },
    { key: 'createdLabel', label: 'Created' },
    { key: 'actions', label: 'Actions', align: 'right', mobileAction: true, render: (row) => {
      const isLastSuperAdmin = row.active
        && row.role_key === superAdminKey
        && activeSuperAdmins <= 1;
      return (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            aria-label={`Edit ${row.name}`}
            onClick={() => setEditingUser(row)}
          >
            <Pencil size={14} /> Edit
          </Button>
          <Button
            type="button"
            disabled={isLastSuperAdmin}
            aria-label={`${row.active ? 'Deactivate' : 'Activate'} ${row.name}`}
            title={isLastSuperAdmin ? 'The last active Super Admin cannot be deactivated.' : undefined}
            onClick={() => setStatusTarget(row)}
          >
            {row.active ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      );
    } },
  ];

  return (
    <>
      <PageHeader
        title="User Management"
        description="Create and manage application accounts and roles."
        crumbs={[{ label: 'User Management' }]}
        actions={hasPermission(PERM.USERS_MANAGE) ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <UserPlus size={16} /> Create Admin
          </Button>
        ) : null}
      />
      <Card>
        <div className="flex flex-wrap items-end gap-3 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name, username, or email" className="min-w-[220px] flex-1" />
          <Select
            label="Role"
            value={roleFilter}
            onChange={setRoleFilter}
            options={[{ value: '', label: 'All roles' }, ...roleOptions]}
          />
          <Select
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
            ]}
          />
        </div>
        {error && <p className="px-4 pb-3 text-sm text-rose-700" role="alert">{error}</p>}
        {loading
          ? <p className="p-6 text-center text-sm text-slate-500" role="status">Loading users…</p>
          : <DataTable columns={columns} rows={filteredUsers} minWidth={900} empty="No users match these filters." />}
      </Card>

      {creating && (
        <EntityFormModal
          title={createAdminTitle}
          fields={CREATE_FIELDS}
          initialValues={{ username: '', first_name: '', last_name: '', email: '', password: '' }}
          onClose={() => setCreating(false)}
          onSave={saveCreate}
          successMessage={`${applicationAdminRole?.name || 'Admin'} account created`}
        />
      )}
      {editingUser && (
        <EntityFormModal
          title={`Edit ${editingUser.name}`}
          fields={editFields}
          initialValues={{
            first_name: editingUser.first_name,
            last_name: editingUser.last_name,
            email: editingUser.email,
            role: editingUser.role_key,
          }}
          onClose={() => setEditingUser(null)}
          onSave={saveEdit}
          successMessage="User account updated"
        />
      )}
      {statusTarget && (
        <ConfirmDialog
          title={`${statusTarget.active ? 'Deactivate' : 'Activate'} account?`}
          message={`${statusTarget.active ? 'Deactivate' : 'Activate'} ${statusTarget.name} (${statusTarget.email})?`}
          confirmLabel={statusTarget.active ? 'Deactivate account' : 'Activate account'}
          onClose={() => setStatusTarget(null)}
          onConfirm={changeStatus}
        />
      )}
    </>
  );
}
