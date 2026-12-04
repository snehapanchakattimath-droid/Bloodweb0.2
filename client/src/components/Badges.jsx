export function BloodGroupBadge({ group, size = 'md' }) {
  const sizes = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-xs',
    lg: 'px-3 py-1.5 text-sm',
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-md bg-[#D62828]/10 font-bold text-[#D62828] ring-1 ring-inset ring-[#D62828]/20 ${sizes[size] || sizes.md}`}
    >
      {group || '—'}
    </span>
  );
}

const STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  'Under Review': 'bg-blue-50 text-blue-700 ring-blue-200',
  Approved: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  Processing: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  Fulfilled: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
  Cancelled: 'bg-slate-100 text-slate-600 ring-slate-200',
  available: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  low_stock: 'bg-amber-50 text-amber-700 ring-amber-200',
  reserved: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  expired: 'bg-rose-50 text-rose-700 ring-rose-200',
  depleted: 'bg-slate-100 text-slate-600 ring-slate-200',
  unavailable: 'bg-slate-100 text-slate-600 ring-slate-200',
  recently_donated: 'bg-blue-50 text-blue-700 ring-blue-200',
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  suspended: 'bg-rose-50 text-rose-700 ring-rose-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  verified: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
  eligible: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  pending_screening: 'bg-amber-50 text-amber-700 ring-amber-200',
  temporarily_deferred: 'bg-orange-50 text-orange-700 ring-orange-200',
  ineligible: 'bg-rose-50 text-rose-700 ring-rose-200',
  accepted: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  declined: 'bg-rose-50 text-rose-700 ring-rose-200',
  notified: 'bg-blue-50 text-blue-700 ring-blue-200',
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-200';
  const label = String(status || '—').replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  );
}

const PRIORITY_STYLES = {
  Normal: 'bg-slate-100 text-slate-700 ring-slate-200',
  Urgent: 'bg-amber-50 text-amber-700 ring-amber-200',
  Critical: 'bg-[#D62828] text-white ring-[#D62828]',
};

export function PriorityBadge({ priority }) {
  const style = PRIORITY_STYLES[priority] || PRIORITY_STYLES.Normal;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}
    >
      {priority || 'Normal'}
    </span>
  );
}
