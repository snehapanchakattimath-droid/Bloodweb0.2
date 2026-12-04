import { useEffect, useState } from 'react';
import { PlusCircle } from 'lucide-react';
import { BloodGroupBadge, StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { adminService, bloodBankService } from '../../services';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../../utils/constants';
import { formatDate, getApiErrorMessage } from '../../utils/formatters';

export default function AdminDonors() {
  const [donors, setDonors] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bloodGroup, setBloodGroup] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [donationForm, setDonationForm] = useState({
    donorProfileId: '',
    bloodBankId: '',
    componentType: 'Whole Blood',
    unitsDonated: 1,
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [donorRes, bankRes] = await Promise.all([
        adminService.getDonors({ limit: 50, ...(bloodGroup ? { bloodGroup } : {}) }),
        bloodBankService.list({ limit: 50 }),
      ]);
      setDonors(donorRes.donors || []);
      setBanks(bankRes.bloodBanks || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloodGroup]);

  const handleEligibility = async (id, screeningStatus) => {
    setError('');
    setMsg('');
    try {
      await adminService.updateDonorEligibility(id, { screeningStatus });
      setMsg('Donor screening status updated.');
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleRecordDonation = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await adminService.recordDonation(donationForm);
      setMsg('Donation recorded and donor total incremented.');
      setDonationForm({
        donorProfileId: '',
        bloodBankId: '',
        componentType: 'Whole Blood',
        unitsDonated: 1,
        notes: '',
      });
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Donor Management &amp; Screening</h2>
          <p className="text-sm text-slate-500">
            Review donor registrations, update medical screening outcomes, and record donations.
          </p>
        </div>

        <select
          value={bloodGroup}
          onChange={(e) => setBloodGroup(e.target.value)}
          className="input-field w-44"
        >
          <option value="">All Blood Groups</option>
          {BLOOD_GROUPS.map((bg) => (
            <option key={bg} value={bg}>
              {bg}
            </option>
          ))}
        </select>
      </div>

      {msg && <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <form onSubmit={handleRecordDonation} className="card space-y-3 p-5">
        <h3 className="text-sm font-bold text-[#14213D]">Record Completed Donation</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <select
            required
            value={donationForm.donorProfileId}
            onChange={(e) => setDonationForm({ ...donationForm, donorProfileId: e.target.value })}
            className="input-field"
          >
            <option value="">Select Donor *</option>
            {donors.map((d) => (
              <option key={d._id} value={d._id}>
                {d.userId?.fullName} ({d.bloodGroup})
              </option>
            ))}
          </select>

          <select
            required
            value={donationForm.bloodBankId}
            onChange={(e) => setDonationForm({ ...donationForm, bloodBankId: e.target.value })}
            className="input-field"
          >
            <option value="">Select Blood Bank *</option>
            {banks.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={donationForm.componentType}
            onChange={(e) => setDonationForm({ ...donationForm, componentType: e.target.value })}
            className="input-field"
          >
            {BLOOD_COMPONENTS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={1}
            max={4}
            value={donationForm.unitsDonated}
            onChange={(e) => setDonationForm({ ...donationForm, unitsDonated: Number(e.target.value) })}
            className="input-field"
            placeholder="Units"
          />

          <button type="submit" className="btn-primary text-xs">
            <PlusCircle className="h-4 w-4" /> Record Donation
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingSpinner label="Loading donors..." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Donor</th>
                <th className="px-4 py-3">Blood Group</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Availability</th>
                <th className="px-4 py-3">Screening Status</th>
                <th className="px-4 py-3">Donations</th>
                <th className="px-4 py-3 text-right">Update Screening</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {donors.map((d) => (
                <tr key={d._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#14213D]">{d.userId?.fullName}</p>
                    <p className="text-xs text-slate-500">{d.userId?.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <BloodGroupBadge group={d.bloodGroup} size="sm" />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{d.city}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.availabilityStatus} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.medicalEligibility?.screeningStatus} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {d.totalDonations} {d.lastDonationDate ? `(${formatDate(d.lastDonationDate)})` : ''}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <select
                      value={d.medicalEligibility?.screeningStatus || 'pending_screening'}
                      onChange={(e) => handleEligibility(d._id, e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      <option value="pending_screening">Pending Screening</option>
                      <option value="eligible">Eligible</option>
                      <option value="temporarily_deferred">Temporarily Deferred</option>
                      <option value="ineligible">Ineligible</option>
                    </select>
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
