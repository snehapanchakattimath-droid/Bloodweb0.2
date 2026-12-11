import { useState } from 'react';
import { Building2, HeartPulse, Lock, RotateCw, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

import shamshadPhoto from './team-shamshad.jpg';
import snehaPhoto from './team-sneha.jpg';
import vedaPhoto from './team-veda.jpg';
import tamkeenPhoto from './team-tamkeen.jpg';

const corePillars = [
  {
    icon: ShieldCheck,
    title: 'Verified Stock Integrity',
    desc: 'Expired, depleted, and unverified units are automatically excluded from search results. Every stock movement is recorded in an immutable transaction audit log.',
  },
  {
    icon: Lock,
    title: 'Privacy & Consent Controls',
    desc: 'Donor contact details remain protected and are never publicly listed. Donors decide when to share contact details upon accepting a request.',
  },
  {
    icon: Building2,
    title: 'Hospital Verification Gate',
    desc: 'Institutional requests require administrator verification of hospital credentials, preventing bulk requests.',
  },
  {
    icon: HeartPulse,
    title: 'Clinical Screening & Safety',
    desc: 'Bloodweb enforces that donor registration does not imply medical clearance—qualified blood bank stock and cross-matching remain mandatory.',
  },
];

const teamMembers = [
  {
    name: 'Shamshad Sayed',
    usn: '2MM25EC415',
    photo: shamshadPhoto,
    icon: Building2,
    role: 'Hospital Verification Gate',
    contribution:
      'Institutional requests require administrator verification of hospital credentials, preventing bulk requests.',
  },
  {
    name: 'Sneha Panchakattimath',
    usn: '2MM24EC031',
    photo: snehaPhoto,
    icon: ShieldCheck,
    role: 'Verified Stock Integrity',
    contribution:
      'Expired, depleted, and unverified units are automatically excluded from search results. Every stock movement is recorded in an immutable transaction audit log.',
  },
  {
    name: 'Veda.G. Navallimath',
    usn: '2MM24EC036',
    photo: vedaPhoto,
    icon: Lock,
    role: 'Privacy & Consent Controls',
    contribution:
      'Donor contact details remain protected and are never publicly listed. Donors decide when to share contact details upon accepting a request.',
  },
  {
    name: 'Syeda Tamkeen Fathima',
    usn: '2MM24EC035',
    photo: tamkeenPhoto,
    icon: HeartPulse,
    role: 'Verified Stock Integrity',
    contribution:
      'Bloodweb enforces that donor registration does not imply medical clearance—qualified blood bank stock and cross-matching remain mandatory.',
  },
];

export default function About() {
  const [flippedCards, setFlippedCards] = useState({});

  const toggleCard = (usn) => {
    setFlippedCards((prev) => ({
      ...prev,
      [usn]: !prev[usn],
    }));
  };

  return (
    <div className="bg-white py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
          About Bloodweb
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-[#14213D] sm:text-4xl">
          Every Drop Counts. Every Life Matters.
        </h1>
        <p className="mt-4 max-w-4xl text-base leading-relaxed text-slate-600">
          Bloodweb is a full-stack Blood Bank Management System engineered to bridge the gap
          between voluntary blood donors, patients in urgent need, verified hospitals, and licensed
          blood banks. By replacing fragmented phone trees with verified inventory tracking and
          privacy-preserving donor alerts, Bloodweb helps medical teams respond faster when every
          minute counts.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {corePillars.map((item) => {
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

        {/* Team Flashcards Section */}
        <section className="mt-16" aria-labelledby="team-heading">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
                Our Team
              </span>
              <h2
                id="team-heading"
                className="mt-1 font-display text-2xl font-extrabold text-[#14213D] sm:text-3xl"
              >
                Meet the Builders
              </h2>
            </div>
            <p className="text-sm text-slate-500">
              Hover or tap any card to view each member&apos;s role and contribution.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {teamMembers.map((member) => {
              const Icon = member.icon;
              const isFlipped = Boolean(flippedCards[member.usn]);

              return (
                <button
                  key={member.usn}
                  type="button"
                  onClick={() => toggleCard(member.usn)}
                  aria-pressed={isFlipped}
                  aria-label={`${member.name}, USN ${member.usn}. ${isFlipped ? 'Showing role details. Activate to flip back.' : 'Activate to view role and contribution.'}`}
                  className={`flashcard group h-[380px] w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D62828] focus-visible:ring-offset-2 rounded-2xl ${
                    isFlipped ? 'is-flipped' : ''
                  }`}
                >
                  <div className="flashcard-inner rounded-2xl">
                    {/* Front Face */}
                    <div className="flashcard-face flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition-shadow duration-300 group-hover:shadow-elevated">
                      <div className="relative h-64 w-full overflow-hidden bg-slate-100">
                        <img
                          src={member.photo}
                          alt={`Portrait of ${member.name} (${member.usn})`}
                          className="h-full w-full object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/20 to-transparent" />
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <h3 className="font-display text-base font-bold text-[#14213D] leading-snug">
                            {member.name}
                          </h3>
                          <p className="mt-1 inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold tracking-wide text-slate-700">
                            {member.usn}
                          </p>
                        </div>

                        <div className="flex items-center justify-end gap-1 text-[11px] font-medium text-slate-400">
                          <RotateCw className="h-3 w-3" />
                          <span>Flip for role</span>
                        </div>
                      </div>
                    </div>

                    {/* Back Face */}
                    <div className="flashcard-face flashcard-back flex flex-col justify-between rounded-2xl border border-[#14213D]/15 bg-[#14213D] p-5 text-white shadow-elevated">
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D62828] text-white shadow-sm">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs font-semibold text-slate-200">
                            {member.usn}
                          </span>
                        </div>

                        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#FCA5A5]">
                          Module &amp; Contribution
                        </p>
                        <h3 className="mt-1 font-display text-lg font-bold text-white leading-snug">
                          {member.role}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                          {member.contribution}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-white/10 pt-3">
                        <span className="text-xs font-semibold text-white">{member.name}</span>
                        <span className="flex items-center gap-1 text-[11px] text-slate-300">
                          <RotateCw className="h-3 w-3" />
                          <span>Flip back</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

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
