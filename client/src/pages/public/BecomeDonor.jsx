import { CheckCircle2, HeartHandshake, ShieldAlert, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function BecomeDonor() {
  return (
    <div className="bg-white py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#14213D] p-8 text-white sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-red-200">
            <HeartHandshake className="h-4 w-4 text-[#D62828]" /> Donor Program
          </span>
          <h1 className="mt-4 font-display text-3xl font-extrabold sm:text-4xl">
            Become a Bloodweb Blood Donor
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
            One voluntary donation can support multiple patients requiring red cells, platelets, or
            plasma. Register your donor profile in minutes and stay in control of your availability
            and privacy.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/register?role=donor" className="btn-primary">
              Register as a Donor
            </Link>
            <Link to="/login" className="rounded-lg border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
              Donor Sign In
            </Link>
          </div>
        </div>

        <div className="mt-8 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Important Medical Eligibility Notice</p>
            <p className="mt-1 text-xs leading-relaxed">
              Creating an account on Bloodweb does not automatically establish medical eligibility
              to donate blood. All donors must undergo qualified clinical screening (hemoglobin,
              blood pressure, health history, and infectious disease testing) at a licensed blood
              bank prior to donation.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#14213D]">
              <UserCheck className="h-5 w-5 text-[#D62828]" /> General Registration Criteria
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              {[
                'Age between 18 and 65 years',
                'Healthy general well-being at the time of donation',
                'Minimum 56–90 days interval between whole blood donations',
                'Valid government ID for verification at the blood bank',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-bold text-[#14213D]">How Donor Privacy Works</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>• Your phone number and email are hidden from public listings by default.</li>
              <li>• When an emergency request matches your blood group and city, you receive an in-app alert.</li>
              <li>• You can Accept or Decline any request and choose whether to share contact details.</li>
              <li>• Toggle your availability status anytime from your Donor Dashboard.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
