import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Building2, CheckCircle2, MapPin, Phone, Search, ShieldAlert } from 'lucide-react';
import { bloodBankService, inventoryService } from '../services';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../utils/constants';
import { formatDate, getApiErrorMessage } from '../utils/formatters';
import { BloodGroupBadge, StatusBadge } from './Badges';
import { EmptyState } from './EmptyState';
import { LoadingSpinner } from './LoadingSpinner';

export function SmartBloodFinderWidget({ initialFilters = {}, onSelectBank }) {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    bloodGroup: initialFilters.bloodGroup || '',
    componentType: initialFilters.componentType || '',
    city: initialFilters.city || '',
    bloodBankId: initialFilters.bloodBankId || '',
    minUnits: initialFilters.minUnits || 1,
    includeCompatible: true,
  });

  const [banks, setBanks] = useState([]);
  const [results, setResults] = useState({ exactMatches: [], compatibleMatches: [], disclaimer: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    bloodBankService
      .list({ limit: 50 })
      .then((res) => setBanks(res.bloodBanks || []))
      .catch(() => {});
  }, []);

  const runSearch = async (activeFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (activeFilters.bloodGroup) params.bloodGroup = activeFilters.bloodGroup;
      if (activeFilters.componentType) params.componentType = activeFilters.componentType;
      if (activeFilters.city) params.city = activeFilters.city;
      if (activeFilters.bloodBankId) params.bloodBankId = activeFilters.bloodBankId;
      if (activeFilters.minUnits) params.minUnits = activeFilters.minUnits;
      params.includeCompatible = String(activeFilters.includeCompatible);

      const data = await inventoryService.search(params);
      setResults(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to search verified blood inventory.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(filters);
  };

  const renderStockCard = (item, isCompatibleFallback = false) => (
    <div key={item._id} className="card flex flex-col justify-between p-5 hover:shadow-elevated">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <BloodGroupBadge group={item.bloodGroup} size="lg" />
            <div>
              <p className="text-sm font-bold text-[#14213D]">{item.componentType}</p>
              <p className="text-xs text-slate-500">Batch: {item.batchReferenceId}</p>
            </div>
          </div>
          <StatusBadge status={item.stockStatus} />
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <div className="flex items-center gap-2 font-semibold text-[#14213D]">
            <Building2 className="h-4 w-4 text-[#D62828]" />
            <span>{item.bloodBank?.name}</span>
            {item.bloodBank?.isVerified && (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" title="Verified Blood Bank" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" />
            <span>
              {item.bloodBank?.city} — {item.bloodBank?.address}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-slate-400" />
            <span>{item.bloodBank?.phone}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <div>
          <p className="text-xs text-slate-500">Verified Units</p>
          <p className="text-lg font-extrabold text-[#14213D]">{item.unitsAvailable} Units</p>
          <p className="text-[11px] text-slate-400">Updated {formatDate(item.updatedAt)}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (onSelectBank) {
              onSelectBank(item);
            } else {
              navigate(
                `/emergency-request?bloodGroup=${encodeURIComponent(item.bloodGroup)}&component=${encodeURIComponent(item.componentType)}&city=${encodeURIComponent(item.bloodBank?.city || '')}`
              );
            }
          }}
          className={isCompatibleFallback ? 'btn-navy py-2 text-xs' : 'btn-primary py-2 text-xs'}
        >
          Request Units
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="card p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Blood Group</label>
            <select
              value={filters.bloodGroup}
              onChange={(e) => setFilters({ ...filters, bloodGroup: e.target.value })}
              className="input-field"
            >
              <option value="">All Blood Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Component</label>
            <select
              value={filters.componentType}
              onChange={(e) => setFilters({ ...filters, componentType: e.target.value })}
              className="input-field"
            >
              <option value="">All Components</option>
              {BLOOD_COMPONENTS.map((comp) => (
                <option key={comp} value={comp}>
                  {comp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">City</label>
            <input
              type="text"
              placeholder="e.g. Austin, Dallas"
              value={filters.city}
              onChange={(e) => setFilters({ ...filters, city: e.target.value })}
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Blood Bank</label>
            <select
              value={filters.bloodBankId}
              onChange={(e) => setFilters({ ...filters, bloodBankId: e.target.value })}
              className="input-field"
            >
              <option value="">All Verified Banks</option>
              {banks.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.city})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <button type="submit" className="btn-primary w-full">
              <Search className="h-4 w-4" /> Search Blood
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={filters.includeCompatible}
              onChange={(e) =>
                setFilters({ ...filters, includeCompatible: e.target.checked })
              }
              className="rounded border-slate-300 text-[#D62828] focus:ring-[#D62828]"
            />
            Include preliminary compatible blood groups (for clinical review)
          </label>
          <span className="text-xs text-slate-500">
            Only verified, non-expired, in-stock inventory is shown.
          </span>
        </div>
      </form>

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>
          <strong>Medical Compatibility Notice:</strong>{' '}
          {results.disclaimer ||
            'Preliminary search assistance only. Final donor and component compatibility must be established by licensed blood bank professionals through required testing and cross-matching.'}
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Searching verified blood bank inventory..." />
      ) : (
        <div className="space-y-8">
          <div>
            <h3 className="mb-3 text-base font-bold text-[#14213D]">
              Exact Verified Matches ({results.exactMatches?.length || 0})
            </h3>
            {results.exactMatches?.length ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {results.exactMatches.map((item) => renderStockCard(item, false))}
              </div>
            ) : (
              <EmptyState
                title="No exact matches available"
                description="Try adjusting your city or component filter, or submit an Emergency Blood Request to alert nearby donors."
              />
            )}
          </div>

          {results.compatibleMatches?.length > 0 && (
            <div>
              <h3 className="mb-3 text-base font-bold text-[#14213D]">
                Preliminary Compatible Alternatives ({results.compatibleMatches.length})
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {results.compatibleMatches.map((item) => renderStockCard(item, true))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
