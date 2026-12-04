import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { StatusBadge } from '../../components/Badges';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { adminService, bloodBankService } from '../../services';
import { getApiErrorMessage } from '../../utils/formatters';

export default function AdminHospitals() {
  const [hospitals, setHospitals] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBank, setSelectedBank] = useState({});

  const load = async () => {
    setLoading(true);
    try {
      const [hRes, bRes] = await Promise.all([
        adminService.getHospitals({ limit: 50 }),
        bloodBankService.list({ limit: 50 }),
      ]);
      setHospitals(hRes.hospitals || []);
      setBanks(bRes.bloodBanks || []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleVerify = async (id, verificationStatus) => {
    setError('');
    try {
      await adminService.verifyHospital(id, {
        verificationStatus,
        verificationNotes:
          verificationStatus === 'rejected'
            ? 'Verification declined during credential audit.'
            : 'Hospital credentials verified by administrator.',
        ...(selectedBank[id] ? { linkedBloodBankId: selectedBank[id] } : {}),
      });
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner label="Loading hospitals..." />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Hospital Management &amp; Verification</h2>
        <p className="text-sm text-slate-500">
          Approve hospital credentials before enabling institutional blood requests.
        </p>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="space-y-4">
        {hospitals.map((h) => (
          <div key={h._id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[#14213D]">{h.hospitalName}</h3>
                <StatusBadge status={h.verificationStatus} />
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Reg #: <strong>{h.registrationNumber}</strong> · {h.city} · {h.email} · {h.phone}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Linked Blood Bank: {h.linkedBloodBankId?.name || 'None'} · Staff Count:{' '}
                {h.authorizedStaff?.length || 0}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedBank[h._id] || h.linkedBloodBankId?._id || ''}
                onChange={(e) => setSelectedBank({ ...selectedBank, [h._id]: e.target.value })}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="">Link Blood Bank (Optional)</option>
                {banks.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.city})
                  </option>
                ))}
              </select>

              {h.verificationStatus !== 'verified' && (
                <button
                  type="button"
                  onClick={() => handleVerify(h._id, 'verified')}
                  className="btn-primary py-1.5 px-3 text-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                </button>
              )}

              {h.verificationStatus !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => handleVerify(h._id, 'rejected')}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <XCircle className="mr-1 inline h-3.5 w-3.5" /> Reject
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
