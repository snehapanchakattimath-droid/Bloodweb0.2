import { useEffect, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { bloodBankService } from '../../services';
import { getApiErrorMessage } from '../../utils/formatters';

export default function AdminBloodBanks() {
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    licenseNumber: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    operatingHours: '24/7 Emergency Services',
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await bloodBankService.list({ limit: 50 });
      setBanks(res.bloodBanks || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await bloodBankService.create({ ...form, isVerified: true, isActive: true });
      setForm({
        name: '',
        licenseNumber: '',
        email: '',
        phone: '',
        city: '',
        address: '',
        operatingHours: '24/7 Emergency Services',
      });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const toggleVerify = async (bank) => {
    setError('');
    try {
      await bloodBankService.update(bank._id, { isVerified: !bank.isVerified });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Participating Blood Banks</h2>
        <p className="text-sm text-slate-500">Add and verify licensed blood bank facilities.</p>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleCreate} className="card space-y-3 p-5">
        <h3 className="text-sm font-bold text-[#14213D]">Register New Blood Bank</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            required
            placeholder="Blood Bank Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="License Number *"
            value={form.licenseNumber}
            onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
            className="input-field"
          />
          <input
            required
            type="email"
            placeholder="Email *"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="Phone *"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="City *"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="input-field"
          />
          <input
            required
            placeholder="Address *"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="input-field"
          />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-primary text-xs">
            <Plus className="h-4 w-4" /> Add Blood Bank
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingSpinner label="Loading blood banks..." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {banks.map((b) => (
            <div key={b._id} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-[#D62828]" />
                  <h3 className="text-sm font-bold text-[#14213D]">{b.name}</h3>
                </div>
                <StatusBadge status={b.isVerified ? 'verified' : 'pending'} />
              </div>
              <p className="mt-2 text-xs text-slate-600">
                {b.city} · {b.licenseNumber}
              </p>
              <p className="mt-1 text-xs text-slate-500">{b.address}</p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs font-bold text-[#14213D]">
                  {b.availableUnits || 0} Units Ready
                </span>
                <button
                  type="button"
                  onClick={() => toggleVerify(b)}
                  className="btn-outline py-1 px-2.5 text-xs"
                >
                  {b.isVerified ? 'Unverify' : 'Verify'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
