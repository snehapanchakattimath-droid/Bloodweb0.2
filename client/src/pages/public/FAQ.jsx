import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Who can use Bloodweb?',
    a: 'Bloodweb serves four user roles: Donors, Patients, Hospitals, and Blood Bank Administrators. Each role has a dedicated portal and role-based permissions.',
  },
  {
    q: 'Are compatibility results in Smart Blood Finder final for transfusion?',
    a: 'No. Compatibility indicators are preliminary search assistance only. Licensed blood bank professionals must perform ABO/Rh typing, antibody screening, and cross-matching before any transfusion.',
  },
  {
    q: 'Why must hospital accounts be verified before submitting requests?',
    a: 'Verification prevents unauthorized institutional blood requests and ensures that hospital staff credentials and registration numbers are validated by an administrator.',
  },
  {
    q: 'How does Bloodweb handle expired blood units?',
    a: 'Inventory batches past their expiry date are automatically flagged as expired, excluded from Smart Blood Finder results, and can be audited and removed by authorized staff.',
  },
  {
    q: 'Is my donor phone number visible to everyone?',
    a: 'No. Donor phone numbers, emails, and street addresses are hidden by default. You choose whether to share contact details when responding to a matched request or in your privacy settings.',
  },
  {
    q: 'What blood components are tracked in Bloodweb?',
    a: 'Bloodweb tracks Whole Blood, Packed Red Blood Cells (PRBC), Platelets, and Plasma across all eight major blood groups (A+, A-, B+, B-, AB+, AB-, O+, O-).',
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <div className="bg-white py-14">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
          Help Center
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-[#14213D]">
          Frequently Asked Questions
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Answers on donor safety, blood bank verification, privacy controls, and request workflows.
        </p>

        <div className="mt-8 space-y-3">
          {FAQS.map((item, i) => (
            <div key={item.q} className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIndex(openIndex === i ? -1 : i)}
                className="flex w-full items-center justify-between px-6 py-4 text-left"
              >
                <span className="text-sm font-bold text-[#14213D]">{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                    openIndex === i ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openIndex === i && (
                <div className="border-t border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
