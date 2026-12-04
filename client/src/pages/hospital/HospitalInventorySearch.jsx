import { useNavigate } from 'react-router-dom';
import { SmartBloodFinderWidget } from '../../components/SmartBloodFinderWidget';

export default function HospitalInventorySearch() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Participating Blood Bank Inventory</h2>
        <p className="text-sm text-slate-500">
          Search verified blood bank stock across cities before placing institutional unit requests.
        </p>
      </div>

      <SmartBloodFinderWidget
        onSelectBank={(item) =>
          navigate(
            `/dashboard/hospital/create-request?bloodGroup=${encodeURIComponent(item.bloodGroup)}&component=${encodeURIComponent(item.componentType)}&city=${encodeURIComponent(item.bloodBank?.city || '')}`
          )
        }
      />
    </div>
  );
}
