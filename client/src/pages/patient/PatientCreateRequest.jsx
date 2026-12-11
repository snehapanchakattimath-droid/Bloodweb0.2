import { useNavigate, useSearchParams } from 'react-router-dom';
import { BloodRequestForm } from '../../components/BloodRequestForm';
import { useAuth } from '../../hooks/useAuth';

export default function PatientCreateRequest() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Submit Blood Request</h2>
        <p className="text-sm text-slate-500">
          Submit a standard or emergency blood request. Matching verified blood banks and eligible
          donors in your city are alerted automatically.
        </p>
      </div>

      <BloodRequestForm
        defaultValues={{
          patientName: user?.fullName || '',
          bloodGroup: searchParams.get('bloodGroup') || 'O+',
          componentType: searchParams.get('component') || 'Packed Red Blood Cells',
          city: searchParams.get('city') || user?.city || '',
          contactPhone: user?.phone || '',
          contactEmail: user?.email || '',
        }}
        onSuccess={(result) => {
          const id = result?.bloodRequest?._id;
          setTimeout(
            () => navigate(id ? `/track/${id}` : '/dashboard/patient/track'),
            900
          );
        }}
      />
    </div>
  );
}
