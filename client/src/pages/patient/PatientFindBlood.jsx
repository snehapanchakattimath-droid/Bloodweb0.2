import { useNavigate } from 'react-router-dom';
import { SmartBloodFinderWidget } from '../../components/SmartBloodFinderWidget';

export default function PatientFindBlood() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Find Blood &amp; Verified Banks</h2>
        <p className="text-sm text-slate-500">
          Search verified non-expired inventory and click Request Units to pre-fill a blood request.
        </p>
      </div>

      <SmartBloodFinderWidget
        onSelectBank={(item) =>
          navigate(
            `/dashboard/patient/create-request?bloodGroup=${encodeURIComponent(item.bloodGroup)}&component=${encodeURIComponent(item.componentType)}&city=${encodeURIComponent(item.bloodBank?.city || '')}&bankId=${encodeURIComponent(item.bloodBank?._id || '')}`
          )
        }
      />
    </div>
  );
}
