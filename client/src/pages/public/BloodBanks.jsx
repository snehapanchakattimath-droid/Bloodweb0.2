import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Clock, Mail, MapPin, Phone, Search } from 'lucide-react';
import { BloodGroupBadge } from '../../components/Badges';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { bloodBankService } from '../../services';

export default function BloodBanks() {
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [city, setCity] = useState('');
  const [search, setSearch] = useState('');

  const fetchBanks = async (params = {}) => {
    setLoading(true);
    setError('');
    try {
      const data = await bloodBankService.list({ limit: 50, ...params });
      setBanks(data.bloodBanks || []);
    } catch {
      setError('Unable to load participating blood banks right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBanks();
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchBanks({
      ...(city ? { city } : {}),
      ...(search ? { search } : {}),
    });
  };

  return (
    <div className="bg-slate-50 py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
            Verified Facilities
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#14213D]">
            Participating Blood Banks
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Browse licensed, verified blood banks and view their live non-expired unit summaries.
          </p>
        </div>

        <form onSubmit={handleFilter} className="card mb-8 grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
          <input
            type="text"
            placeholder="Search by blood bank name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field"
          />
          <input
            type="text"
            placeholder="Filter by city..."
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="input-field"
          />
          <button type="submit" className="btn-primary">
            <Search className="h-4 w-4" /> Filter Blood Banks
          </button>
        </form>

        {loading ? (
          <LoadingSpinner label="Loading verified blood banks..." />
        ) : error ? (
          <EmptyState title="Failed to load blood banks" description={error} />
        ) : banks.length === 0 ? (
          <EmptyState
            title="No verified blood banks found"
            description="Try clearing your city or name filter."
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {banks.map((bank) => (
              <div key={bank._id} className="card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14213D]/10 text-[#14213D]">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-bold text-[#14213D]">{bank.name}</h2>
                  <p className="mt-0.5 text-xs text-slate-500">License: {bank.licenseNumber}</p>

                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      <span>
                        {bank.address}, {bank.city}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-slate-400" />
                      <span>{bank.phone}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-slate-400" />
                      <span>{bank.email}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-slate-400" />
                      <span>{bank.operatingHours}</span>
                    </p>
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-xs font-semibold text-slate-700">
                      Available Stock ({bank.availableUnits || 0} Total Units)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(bank.stockByGroup || {}).length > 0 ? (
                        Object.entries(bank.stockByGroup).map(([bg, count]) => (
                          <div key={bg} className="inline-flex items-center gap-1 rounded-md bg-slate-100 pr-2 text-xs">
                            <BloodGroupBadge group={bg} size="sm" />
                            <span className="font-semibold text-slate-700">{count}</span>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No active units listed</span>
                      )}
                    </div>
                  </div>
                </div>

                <Link
                  to={`/find-blood?bloodBankId=${bank._id}`}
                  className="btn-outline mt-5 w-full py-2 text-xs"
                >
                  View Detailed Stock
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
