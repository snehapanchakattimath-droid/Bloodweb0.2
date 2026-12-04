import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Droplet,
  HeartHandshake,
  MapPin,
  Search,
  ShieldCheck,
  Siren,
  Users,
} from 'lucide-react';
import { BloodGroupBadge } from '../../components/Badges';
import { bloodBankService, publicService } from '../../services';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../../utils/constants';

const DEMO_TESTIMONIALS = [
  {
    quote:
      'Bloodweb helped our transfusion desk locate verified O- packed red blood cells within minutes during a midnight trauma emergency.',
    author: 'Dr. Elena R. (Demo Content)',
    role: 'Transfusion Coordinator, Demo Regional Hospital',
  },
  {
    quote:
      'I receive instant notifications whenever my blood group is needed in my city, and my contact details stay private until I choose to respond.',
    author: 'Jordan M. (Demo Content)',
    role: 'Verified Blood Donor',
  },
  {
    quote:
      'Knowing exactly which blood banks have verified, non-expired stock saved our family hours of anxious phone calls.',
    author: 'Alex R. (Demo Content)',
    role: 'Patient Family Member',
  },
];

const HOME_FAQS = [
  {
    q: 'Does registering as a donor mean I am automatically eligible to donate?',
    a: 'No. Registration only creates your donor profile. Final medical eligibility must always be confirmed through qualified clinical screening at a licensed blood bank.',
  },
  {
    q: 'How does Bloodweb protect donor and patient privacy?',
    a: 'Donor phone numbers, emails, and addresses are hidden by default and only shared with explicit donor consent. Patient medical notes are restricted to authorized reviewers.',
  },
  {
    q: 'Are expired or unverified blood units ever listed in Find Blood?',
    a: 'Never. The Smart Blood Finder strictly filters for verified participating blood banks, positive unit counts, and non-expired stock.',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [banks, setBanks] = useState([]);
  const [search, setSearch] = useState({ bloodGroup: 'O+', componentType: '', city: '' });
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    publicService.getStats().then(setStats).catch(() => {});
    bloodBankService
      .list({ limit: 4 })
      .then((res) => setBanks(res.bloodBanks || []))
      .catch(() => {});
  }, []);

  const handleFindBlood = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.bloodGroup) params.set('bloodGroup', search.bloodGroup);
    if (search.componentType) params.set('componentType', search.componentType);
    if (search.city) params.set('city', search.city);
    navigate(`/find-blood?${params.toString()}`);
  };

  const stockMap = new Map(
    (stats?.bloodGroupStock || []).map((item) => [item.bloodGroup, item.units])
  );

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-[#14213D] text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#D62828]/20 blur-3xl" />
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-red-200">
                <Droplet className="h-3.5 w-3.5 fill-[#D62828] text-[#D62828]" />
                <span>Every Drop Counts. Every Life Matters.</span>
              </div>

              <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                The link that <span className="text-[#D62828]">Save&apos;s The life.</span>
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Bloodweb unites blood donors, patients, verified hospitals, and licensed blood banks
                into one real-time coordination network with smart inventory search and rapid
                emergency response.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/find-blood" className="btn-primary px-6 py-3 text-sm">
                  <Search className="h-4 w-4" /> Find Blood Now
                </Link>
                <Link
                  to="/emergency-request"
                  className="inline-flex items-center gap-2 rounded-lg border border-red-400/40 bg-red-500/15 px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#D62828]"
                >
                  <Siren className="h-4 w-4" /> Emergency Blood Request
                </Link>
                <Link
                  to="/become-donor"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  Become a Donor
                </Link>
              </div>
            </div>

            {/* 2. Find Blood Quick Search Form */}
            <div className="lg:col-span-5">
              <form
                onSubmit={handleFindBlood}
                className="rounded-2xl border border-white/10 bg-white p-6 text-slate-900 shadow-elevated"
              >
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
                  <div className="rounded-lg bg-[#D62828]/10 p-2 text-[#D62828]">
                    <Search className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#14213D]">Smart Blood Finder</h2>
                    <p className="text-xs text-slate-500">Search verified, non-expired stock</p>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Blood Group
                    </label>
                    <select
                      value={search.bloodGroup}
                      onChange={(e) => setSearch({ ...search, bloodGroup: e.target.value })}
                      className="input-field"
                    >
                      <option value="">Any Blood Group</option>
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Blood Component
                    </label>
                    <select
                      value={search.componentType}
                      onChange={(e) => setSearch({ ...search, componentType: e.target.value })}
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
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      City / Location
                    </label>
                    <input
                      type="text"
                      placeholder="Enter city (e.g. Austin)"
                      value={search.city}
                      onChange={(e) => setSearch({ ...search, city: e.target.value })}
                      className="input-field"
                    />
                  </div>

                  <button type="submit" className="btn-primary w-full py-3">
                    <Search className="h-4 w-4" /> Check Live Availability
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Live Project Statistics from MongoDB */}
      <section className="border-b border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="card p-5 text-center">
              <Users className="mx-auto h-6 w-6 text-[#D62828]" />
              <p className="mt-2 text-3xl font-extrabold text-[#14213D]">
                {stats ? stats.totalDonors : '—'}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Registered Donors
              </p>
            </div>
            <div className="card p-5 text-center">
              <Building2 className="mx-auto h-6 w-6 text-[#14213D]" />
              <p className="mt-2 text-3xl font-extrabold text-[#14213D]">
                {stats ? stats.verifiedBloodBanks : '—'}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Verified Blood Banks
              </p>
            </div>
            <div className="card p-5 text-center">
              <Droplet className="mx-auto h-6 w-6 text-[#D62828]" />
              <p className="mt-2 text-3xl font-extrabold text-[#14213D]">
                {stats ? stats.availableUnits : '—'}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Verified Units Available
              </p>
            </div>
            <div className="card p-5 text-center">
              <Activity className="mx-auto h-6 w-6 text-emerald-600" />
              <p className="mt-2 text-3xl font-extrabold text-[#14213D]">
                {stats ? stats.fulfilledRequests : '—'}
              </p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Fulfilled Requests
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Blood Group Cards */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
                Live Inventory Snapshot
              </span>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-[#14213D] sm:text-3xl">
                Verified Units by Blood Group
              </h2>
            </div>
            <Link to="/find-blood" className="text-sm font-semibold text-[#D62828] hover:underline">
              Explore Smart Blood Finder →
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
            {BLOOD_GROUPS.map((bg) => {
              const units = stockMap.get(bg) ?? 0;
              return (
                <Link
                  key={bg}
                  to={`/find-blood?bloodGroup=${encodeURIComponent(bg)}`}
                  className="card group flex flex-col items-center p-4 text-center transition hover:-translate-y-0.5 hover:border-[#D62828]/40 hover:shadow-elevated"
                >
                  <BloodGroupBadge group={bg} size="lg" />
                  <p className="mt-3 text-xl font-extrabold text-[#14213D]">{units}</p>
                  <p className="text-[11px] font-medium text-slate-500">Units Ready</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. How Bloodweb Works */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
              Seamless Coordination
            </span>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-[#14213D] sm:text-3xl">
              How Bloodweb Works
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                icon: Search,
                step: '01',
                title: 'Search Verified Blood Banks',
                desc: 'Filter non-expired, verified inventory by blood group, component, and city with clinical compatibility guidance.',
              },
              {
                icon: Siren,
                step: '02',
                title: 'Submit Normal or Emergency Requests',
                desc: 'Patients and verified hospitals submit requests that automatically match blood banks and notify compatible donors.',
              },
              {
                icon: ShieldCheck,
                step: '03',
                title: 'Screen, Cross-Match & Fulfill',
                desc: 'Licensed blood banks verify clinical screening and cross-matching before issuing units with full inventory audit logs.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="card p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D62828]/10 text-[#D62828]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-display text-2xl font-extrabold text-slate-200">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-[#14213D]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Participating Blood Bank Availability */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
                Verified Network
              </span>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-[#14213D] sm:text-3xl">
                Participating Blood Banks
              </h2>
            </div>
            <Link to="/blood-banks" className="text-sm font-semibold text-[#D62828] hover:underline">
              View All Blood Banks →
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {banks.map((bank) => (
              <div key={bank._id} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                    </span>
                    <span className="text-xs font-bold text-[#D62828]">
                      {bank.availableUnits || 0} Units
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#14213D]">{bank.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5" /> {bank.city}
                  </p>
                  <p className="mt-2 text-xs text-slate-600">{bank.operatingHours}</p>
                </div>

                <Link
                  to={`/find-blood?bloodBankId=${bank._id}`}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#14213D] hover:text-[#D62828]"
                >
                  Check Bank Stock <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Become a Donor Banner + Emergency Request Section */}
      <section className="py-8">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="rounded-2xl bg-[#14213D] p-8 text-white">
            <HeartHandshake className="h-9 w-9 text-[#D62828]" />
            <h3 className="mt-4 font-display text-2xl font-extrabold">
              Ready to Become a Blood Donor?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Join our privacy-first donor registry. Control your availability status, review
              donation history, and receive alerts only when compatible requests arise nearby.
            </p>
            <Link to="/become-donor" className="btn-primary mt-6">
              Become a Donor
            </Link>
          </div>

          <div className="rounded-2xl bg-[#D62828] p-8 text-white">
            <Siren className="h-9 w-9 text-white" />
            <h3 className="mt-4 font-display text-2xl font-extrabold">
              Need Blood Urgently?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-red-100">
              Submit an emergency blood request to immediately query verified blood bank inventory
              and alert compatible donors in your city.
            </p>
            <Link
              to="/emergency-request"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-[#D62828] transition hover:bg-slate-100"
            >
              Create Emergency Request <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. Demo Testimonials */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
                Demo Showcase
              </span>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-[#14213D]">
                Community Stories (Demo Content)
              </h2>
            </div>
            <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
              Illustrative Demo Testimonials
            </span>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {DEMO_TESTIMONIALS.map((t) => (
              <div key={t.author} className="card p-6">
                <p className="text-sm italic leading-relaxed text-slate-700">&ldquo;{t.quote}&rdquo;</p>
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-sm font-bold text-[#14213D]">{t.author}</p>
                  <p className="text-xs text-slate-500">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. FAQ Preview */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-2xl font-extrabold text-[#14213D] sm:text-3xl">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {HOME_FAQS.map((item, idx) => (
              <div key={item.q} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <span className="text-sm font-bold text-[#14213D]">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="border-t border-slate-100 px-5 py-3.5 text-sm text-slate-600">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 text-center">
            <Link to="/faq" className="text-sm font-semibold text-[#D62828] hover:underline">
              View All FAQs →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
