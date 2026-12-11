import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { BloodRequestForm } from '../../components/BloodRequestForm';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { hospitalService } from '../../services';

export default function HospitalCreateRequest() {
  const [hospital, setHospital] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    hospitalService
      .getProfile()
      .then((res) => setHospital(res.hospital))
      .catch(() => setError('Unable to verify hospital profile.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Checking hospital verification..." />;
  if (error) return <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  if (hospital?.verificationStatus !== 'verified') {
    return (
      <div className="card max-w-2xl p-8 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-amber-500" />
        <h2 className="mt-4 text-xl font-bold text-[#14213D]">Hospital Verification Required</h2>
        <p className="mt-2 text-sm text-slate-600">
          Only verified hospital accounts are authorized to submit institutional blood requests.
          Current verification status: <strong className="uppercase">{hospital?.verificationStatus}</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#14213D]">Request Blood Units</h2>
        <p className="text-sm text-slate-500">
          Submit an institutional request on behalf of {hospital.hospitalName}.
        </p>
      </div>

      <BloodRequestForm
        defaultValues={{
          hospitalName: hospital.hospitalName,
          city: searchParams.get('city') || hospital.city,
          bloodGroup: searchParams.get('bloodGroup') || 'O+',
          componentType: searchParams.get('component') || 'Packed Red Blood Cells',
          contactPhone: hospital.phone,
          contactEmail: hospital.email,
        }}
        onSuccess={(result) => {
          const id = result?.bloodRequest?._id;
          setTimeout(
            () => navigate(id ? `/track/${id}` : '/dashboard/hospital/requests'),
            900
          );
        }}
      />
    </div>
  );
}
