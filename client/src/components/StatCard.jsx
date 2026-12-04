export function StatCard({ title, value, subtitle, icon: Icon, accent = 'navy' }) {
  const accentClasses = {
    red: 'bg-[#D62828]/10 text-[#D62828]',
    navy: 'bg-[#14213D]/10 text-[#14213D]',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold text-[#14213D] sm:text-3xl">{value ?? '0'}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl p-3 ${accentClasses[accent] || accentClasses.navy}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
