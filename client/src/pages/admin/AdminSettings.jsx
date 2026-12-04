import { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Save } from 'lucide-react';
import { NotificationsPanel } from '../../components/NotificationsPanel';
import { useAuth } from '../../hooks/useAuth';
import { adminService, authService } from '../../services';
import { formatDateTime, getApiErrorMessage } from '../../utils/formatters';

export default function AdminSettings() {
  const { user, refreshMe } = useAuth();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    city: user?.city || '',
  });
  const [messages, setMessages] = useState([]);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getContactMessages()
      .then((res) => setMessages(res.messages || []))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaved('');
    setError('');
    try {
      await authService.updateMe(form);
      await refreshMe();
      setSaved('Administrator profile updated.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-8">
      <div className="max-w-2xl space-y-4">
        <h2 className="text-xl font-bold text-[#14213D]">Administrator Settings</h2>

        {saved && (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{saved}</span>
          </div>
        )}
        {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <form onSubmit={handleSave} className="card space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">City</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <button type="submit" className="btn-primary text-xs">
            <Save className="h-4 w-4" /> Save Settings
          </button>
        </form>
      </div>

      <div className="card p-6">
        <div className="mb-4 flex items-center gap-2">
          <Mail className="h-5 w-5 text-[#D62828]" />
          <h3 className="text-base font-bold text-[#14213D]">Public Contact Inquiries</h3>
        </div>
        {messages.length === 0 ? (
          <p className="text-sm text-slate-500">No contact messages submitted yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {messages.map((m) => (
              <div key={m._id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#14213D]">
                    {m.subject} — {m.fullName} ({m.email})
                  </p>
                  <span className="text-xs text-slate-400">{formatDateTime(m.createdAt)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{m.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <NotificationsPanel />
    </div>
  );
}
