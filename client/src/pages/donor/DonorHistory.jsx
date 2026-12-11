import { useEffect, useState } from 'react';
import { BloodGroupBadge, StatusBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { donorService } from '../../services';
import { formatDate } from '../../utils/formatters';

export default function DonorHistory() {
  const [donations, setDonations] = useState([]);
  const [summary, setSummary] = useState({ totalDonations: 0, lastDonationDate: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    donorService
      .getHistory()
      .then((res) => {
        setDonations(res.donations || []);
        setSummary(res.summary || { totalDonations: 0, lastDonationDate: null });
      })
      .catch(() => setError('Unable to load donation history.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading donation history..." />;
  if (error) return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14213D]">Donation History</h2>
          <p className="text-sm text-slate-500">
            Total completed donations: <strong>{summary.totalDonations}</strong>
            {summary.lastDonationDate && ` · Last donated ${formatDate(summary.lastDonationDate)}`}
          </p>
        </div>
      </div>

      {donations.length === 0 ? (
        <EmptyState
          title="No donations recorded yet"
          description="Your completed blood bank donations will appear here once recorded by authorized staff."
        />
      ) : (
        <div className="card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Blood Bank</th>
                <th className="px-4 py-3">Blood Group</th>
                <th className="px-4 py-3">Component</th>
                <th className="px-4 py-3">Units</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {donations.map((d) => (
                <tr key={d._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-[#14213D]">{formatDate(d.donationDate)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#14213D]">{d.bloodBankId?.name || 'Blood Bank'}</p>
                    <p className="text-xs text-slate-500">{d.bloodBankId?.city}</p>
                  </td>
                  <td className="px-4 py-3">
                    <BloodGroupBadge group={d.bloodGroup} size="sm" />
                  </td>
                  <td className="px-4 py-3 text-slate-700">{d.componentType}</td>
                  <td className="px-4 py-3 font-bold text-[#14213D]">{d.unitsDonated}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{d.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
