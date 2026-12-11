import { useEffect, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { donorService } from '../../services';
import { getApiErrorMessage } from '../../utils/formatters';

export default function DonorSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');
  const [settings, setSettings] = useState({
    availabilityStatus: 'available',
    consentToShareContact: false,
    emergencyNotificationOptIn: true,
  });

  useEffect(() => {
    donorService
      .getMyProfile()
      .then(({ donor }) => {
        if (!donor) return;
        setSettings({
          availabilityStatus: donor.availabilityStatus || 'available',
          consentToShareContact: Boolean(donor.privacySettings?.consentToShareContact),
          emergencyNotificationOptIn: donor.privacySettings?.emergencyNotificationOptIn ?? true,
        });
      })
      .catch((err) => setError(getApiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setError('');
    try {
      await Promise.all([
        donorService.updateAvailability(settings.availabilityStatus),
        donorService.updateProfile({
          consentToShareContact: settings.consentToShareContact,
          emergencyNotificationOptIn: settings.emergencyNotificationOptIn,
        }),
      ]);
      setSavedMsg('Availability and privacy settings saved.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading settings..." />;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Availability &amp; Privacy Settings</h2>
        <p className="text-sm text-slate-500">
          Control when you appear in donor matching and how your contact details are protected.
        </p>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{savedMsg}</span>
        </div>
      )}
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleSave} className="card space-y-5 p-6">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Donation Availability Status
          </label>
          <select
            value={settings.availabilityStatus}
            onChange={(e) => setSettings({ ...settings, availabilityStatus: e.target.value })}
            className="input-field"
          >
            <option value="available">Available to Donate</option>
            <option value="unavailable">Temporarily Unavailable</option>
            <option value="recently_donated">Recently Donated (Recovery Period)</option>
          </select>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4">
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.emergencyNotificationOptIn}
              onChange={(e) =>
                setSettings({ ...settings, emergencyNotificationOptIn: e.target.checked })
              }
              className="mt-1 rounded"
            />
            <span>
              <strong>Receive Emergency Blood Alerts</strong>
              <span className="block text-xs text-slate-500">
                Notify me when a patient or hospital in my city urgently needs my blood group.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.consentToShareContact}
              onChange={(e) =>
                setSettings({ ...settings, consentToShareContact: e.target.checked })
              }
              className="mt-1 rounded"
            />
            <span>
              <strong>Allow Contact Disclosure to Verified Facilities</strong>
              <span className="block text-xs text-slate-500">
                Keep off to stay fully private until you explicitly accept an individual request.
              </span>
            </span>
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
