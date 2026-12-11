import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, Save, Trash2, UserCheck } from 'lucide-react';
import { StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { hospitalService } from '../../services';
import { getApiErrorMessage } from '../../utils/formatters';

export default function HospitalProfileStaff() {
  const [hospital, setHospital] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    hospitalName: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    hospitalType: 'private',
  });

  const [staffForm, setStaffForm] = useState({
    fullName: '',
    roleTitle: '',
    email: '',
    phone: '',
    licenseId: '',
  });

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await hospitalService.getProfile();
      const h = res?.hospital;
      if (!h) return;
      setHospital(h);
      setForm({
        hospitalName: h.hospitalName || '',
        email: h.email || '',
        phone: h.phone || '',
        city: h.city || '',
        address: h.address || '',
        hospitalType: h.hospitalType || 'private',
      });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await hospitalService.updateProfile(form);
      setHospital(res.hospital);
      setMessage('Hospital profile updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await hospitalService.addStaff(staffForm);
      setHospital((prev) => ({ ...prev, authorizedStaff: res.authorizedStaff }));
      setStaffForm({ fullName: '', roleTitle: '', email: '', phone: '', licenseId: '' });
      setMessage('Authorized staff member added.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleToggleStaff = async (staffId) => {
    try {
      const res = await hospitalService.toggleStaff(staffId);
      setHospital((prev) => ({ ...prev, authorizedStaff: res.authorizedStaff }));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleRemoveStaff = async (staffId) => {
    try {
      const res = await hospitalService.removeStaff(staffId);
      setHospital((prev) => ({ ...prev, authorizedStaff: res.authorizedStaff }));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading hospital profile..." />;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Hospital Profile &amp; Authorized Staff</h2>
          <p className="text-sm text-slate-500">Registration #: {hospital?.registrationNumber}</p>
        </div>
        <StatusBadge status={hospital?.verificationStatus} />
      </div>

      {message && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{message}</span>
        </div>
      )}
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleSaveProfile} className="card space-y-4 p-6">
        <h3 className="text-base font-bold text-[#14213D]">Facility Information</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Hospital Name</label>
            <input
              required
              value={form.hospitalName}
              onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Official Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">City</label>
            <input
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Type</label>
            <select
              value={form.hospitalType}
              onChange={(e) => setForm({ ...form, hospitalType: e.target.value })}
              className="input-field"
            >
              <option value="private">Private</option>
              <option value="government">Government</option>
              <option value="trust">Trust</option>
              <option value="clinic">Clinic</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Address</label>
            <input
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-field"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Update Hospital Profile'}
          </button>
        </div>
      </form>

      <div className="card space-y-5 p-6">
        <div className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-[#D62828]" />
          <h3 className="text-base font-bold text-[#14213D]">Authorized Staff Accounts</h3>
        </div>

        <form onSubmit={handleAddStaff} className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-5">
          <input
            required
            placeholder="Staff Full Name *"
            value={staffForm.fullName}
            onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="Role Title *"
            value={staffForm.roleTitle}
            onChange={(e) => setStaffForm({ ...staffForm, roleTitle: e.target.value })}
            className="input-field"
          />
          <input
            required
            type="email"
            placeholder="Staff Email *"
            value={staffForm.email}
            onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
            className="input-field"
          />
          <input
            placeholder="License ID"
            value={staffForm.licenseId}
            onChange={(e) => setStaffForm({ ...staffForm, licenseId: e.target.value })}
            className="input-field"
          />
          <button type="submit" className="btn-navy text-xs">
            <Plus className="h-4 w-4" /> Add Staff
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Email</th>
                <th className="px-4 py-2.5">License ID</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(hospital?.authorizedStaff || []).map((s) => (
                <tr key={s._id}>
                  <td className="px-4 py-3 font-semibold text-[#14213D]">{s.fullName}</td>
                  <td className="px-4 py-3 text-slate-600">{s.roleTitle}</td>
                  <td className="px-4 py-3 text-slate-600">{s.email}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{s.licenseId || '—'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.isActive ? 'active' : 'suspended'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStaff(s._id)}
                        className="btn-outline py-1 px-2.5 text-xs"
                      >
                        {s.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStaff(s._id)}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                        title="Remove staff"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!hospital?.authorizedStaff?.length && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
                    No authorized staff added yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
