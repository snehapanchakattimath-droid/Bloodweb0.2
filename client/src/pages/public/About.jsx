import { Building2, HeartPulse, Lock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function About() {
  return (
    <div className="bg-white py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
          About Bloodweb
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-[#14213D] sm:text-4xl">
          Every Drop Counts. Every Life Matters.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          Bloodweb is a full-stack Blood Bank Management System engineered to bridge the gap
          between voluntary blood donors, patients in urgent need, verified hospitals, and licensed
          blood banks. By replacing fragmented phone trees with verified inventory tracking and
          privacy-preserving donor alerts, Bloodweb helps medical teams respond faster when every
          minute counts.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {[
            {
              icon: ShieldCheck,
              title: 'Verified Stock Integrity',
              desc: 'Expired, depleted, and unverified units are automatically excluded from search results. Every stock movement is recorded in an immutable transaction audit log., :-Sneha P ',
            },
            {
              icon: Lock,
              title: 'Privacy & Consent Controls',
              desc: 'Donor contact details remain protected and are never publicly listed. Donors decide when to share contact details upon accepting a request.,:-  Veda N ',
            },
            {
              icon: Building2,
              title: 'Hospital Verification Gate',
              desc: 'Institutional requests require administrator verification of hospital credentials, preventing bulk requests., :- Shamshad sayed   ',
            },
            {
              icon: HeartPulse,
              title: 'Clinical Screening First',
              desc: 'Bloodweb enforces that donor registration does not imply medical clearance—qualified blood bank screening and cross-matching remain mandatory.,     :- Syeda Tamkeen ',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="card p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D62828]/10 text-[#D62828]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-[#14213D]">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap gap-3 rounded-2xl bg-slate-50 p-6">
          <Link to="/find-blood" className="btn-primary">
            Search Blood Inventory
          </Link>
          <Link to="/register" className="btn-navy">
            Join Bloodweb Network
          </Link>
        </div>
      </div>
    </div>
  );
}
