import { useSearchParams } from 'react-router-dom';
import { SmartBloodFinderWidget } from '../../components/SmartBloodFinderWidget';

export default function FindBlood() {
  const [searchParams] = useSearchParams();

  const initialFilters = {
    bloodGroup: searchParams.get('bloodGroup') || '',
    componentType: searchParams.get('componentType') || '',
    city: searchParams.get('city') || '',
    bloodBankId: searchParams.get('bloodBankId') || '',
  };

  return (
    <div className="bg-slate-50 py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
            Smart Blood Finder
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-[#14213D]">
            Search Verified Blood &amp; Components
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Browse real-time, non-expired blood units across verified participating blood banks.
          </p>
        </div>

        <SmartBloodFinderWidget initialFilters={initialFilters} />
      </div>
    </div>
  );
}
