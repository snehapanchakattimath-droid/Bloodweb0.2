import { Link, useSearchParams } from 'react-router-dom';
import { Lock, ShieldAlert, Siren } from 'lucide-react';
import { BloodRequestForm } from '../../components/BloodRequestForm';
import AmbulanceAnimation from '../../components/AmbulanceAnimation';
import { useAuth } from '../../hooks/useAuth';

export default function EmergencyRequest() {
  const { user, isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();

  const canSubmit = isAuthenticated && ['patient', 'hospital'].includes(user?.role);

  return (
    <div className="bg-slate-50 py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 rounded-2xl bg-[#D62828] p-7 text-white shadow-sm">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div className="flex items-center gap-3">
              <Siren className="h-8 w-8 shrink-0" />
              <div>
                <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
                  Emergency Blood Request
                </h1>
                <p className="mt-1 text-sm text-red-100">
                  Submit an urgent request to immediately match verified blood banks and alert
                  compatible donors in your city.
                </p>
              </div>
            </div>
            <AmbulanceAnimation className="max-w-[260px] shrink-0 bg-white/10 p-2.5" />
          </div>
        </div>

        {canSubmit ? (
          <BloodRequestForm
            isEmergencyDefault
            defaultValues={{
              bloodGroup: searchParams.get('bloodGroup') || 'O+',
              componentType: searchParams.get('component') || 'Packed Red Blood Cells',
              city: searchParams.get('city') || user?.city || '',
              contactPhone: user?.phone || '',
              contactEmail: user?.email || '',
              patientName: user?.role === 'patient' ? user.fullName : '',
            }}
          />
        ) : (
          <div className="card p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[#D62828]">
              {isAuthenticated ? <ShieldAlert className="h-7 w-7" /> : <Lock className="h-7 w-7" />}
            </div>
            <h2 className="mt-4 text-xl font-bold text-[#14213D]">
              {isAuthenticated
                ? 'Patient or Verified Hospital Account Required'
                : 'Sign In to Submit an Emergency Request'}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
              {isAuthenticated
                ? `You are currently signed in as a ${user.role}. Only Patient or verified Hospital accounts can create blood requests so that status tracking and medical accountability remain secure.`
                : 'To prevent duplicate or fraudulent alerts and enable real-time request tracking, please sign in or register as a Patient or Hospital.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {!isAuthenticated && (
                <>
                  <Link to="/login" className="btn-primary">
                    Sign In
                  </Link>
                  <Link to="/register?role=patient" className="btn-navy">
                    Register as Patient
                  </Link>
                </>
              )}
              <Link to="/find-blood" className="btn-outline">
                Search Available Blood Banks
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
