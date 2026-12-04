import { useEffect, useState } from 'react';
import { Search, ShieldCheck, UserX } from 'lucide-react';
import { StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { adminService } from '../../services';
import { formatDate, getApiErrorMessage } from '../../utils/formatters';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [error, setError] = useState('');

  const loadUsers = async () => {
    setLoading(true);
    try {
      const data = await adminService.getUsers({
        limit: 50,
        ...(search ? { search } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      });
      setUsers(data.users || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter]);

  const handleUpdate = async (id, payload) => {
    setError('');
    try {
      await adminService.updateUserStatus(id, payload);
      await loadUsers();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">User Management</h2>
        <p className="text-sm text-slate-500">Search accounts, verify profiles, or suspend access.</p>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadUsers();
        }}
        className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-4"
      >
        <input
          type="text"
          placeholder="Search name, email, city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-field sm:col-span-2"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input-field"
        >
          <option value="">All Roles</option>
          <option value="donor">Donor</option>
          <option value="patient">Patient</option>
          <option value="hospital">Hospital</option>
          <option value="admin">Admin</option>
        </select>
        <button type="submit" className="btn-primary">
          <Search className="h-4 w-4" /> Search
        </button>
      </form>

      {loading ? (
        <LoadingSpinner label="Loading users..." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Verified</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#14213D]">{u.fullName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 capitalize">{u.role}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{u.city || '—'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={u.status} />
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {u.isVerified ? (
                      <span className="font-semibold text-emerald-700">Verified</span>
                    ) : (
                      <span className="text-slate-400">Unverified</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      {!u.isVerified && (
                        <button
                          type="button"
                          onClick={() => handleUpdate(u._id, { isVerified: true })}
                          className="btn-outline py-1 px-2.5 text-xs"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" /> Verify
                        </button>
                      )}
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(u._id, {
                              status: u.status === 'suspended' ? 'active' : 'suspended',
                            })
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            u.status === 'suspended'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-red-50 text-red-700 hover:bg-red-100'
                          }`}
                        >
                          <UserX className="mr-1 inline h-3.5 w-3.5" />
                          {u.status === 'suspended' ? 'Activate' : 'Suspend'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
