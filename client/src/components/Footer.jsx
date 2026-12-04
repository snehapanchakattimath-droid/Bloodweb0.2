import { Link } from 'react-router-dom';
import { Droplet, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-[#14213D] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D62828] text-white">
                <Droplet className="h-5 w-5 fill-current" />
              </div>
              <span className="font-display text-lg font-extrabold text-white">
                Blood<span className="text-[#D62828]">web</span>
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Every Drop Counts. Every Life Matters. Connecting blood donors, patients, hospitals,
              and verified blood banks on one centralized, privacy-first platform.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs text-slate-200">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Medical screening & cross-match required</span>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Quick Links</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/find-blood" className="hover:text-white">Find Blood</Link></li>
              <li><Link to="/blood-banks" className="hover:text-white">Participating Blood Banks</Link></li>
              <li><Link to="/become-donor" className="hover:text-white">Become a Donor</Link></li>
              <li><Link to="/emergency-request" className="hover:text-white">Emergency Blood Request</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Resources</h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link to="/about" className="hover:text-white">About Bloodweb</Link></li>
              <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Support</Link></li>
              <li><Link to="/register" className="hover:text-white">Create Account</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Emergency Desk</h4>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#D62828]" />
                <span>24/7 Helpline: +91 9741019351</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#D62828]" />
                <span>snehapanchakattimath@gmail.com</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#D62828]" />
                <span>Central Blood Coordination Network</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} Bloodweb Blood Bank Management System. All rights reserved.</p>
          <p>
            Clinical Notice: Compatibility tools provide preliminary guidance only; licensed blood
            bank testing is mandatory.
          </p>
        </div>
      </div>
    </footer>
  );
}
