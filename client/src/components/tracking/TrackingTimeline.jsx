import { Check, Clock, HeartHandshake, MapPin, Navigation, Send, XCircle } from 'lucide-react';
import { formatDateTime } from '../../utils/formatters';

const STEPS = [
  {
    key: 'request_sent',
    title: 'Request sent',
    subtitle: 'Blood request dispatched to matched donors and hospital',
    icon: Send,
  },
  {
    key: 'accepted',
    title: 'Donor accepted',
    subtitle: 'A compatible donor confirmed your request',
    icon: HeartHandshake,
  },
  {
    key: 'on_the_way',
    title: 'Donor on the way',
    subtitle: 'Heading toward the hospital',
    icon: Navigation,
  },
  {
    key: 'arrived',
    title: 'Donor arrived',
    subtitle: 'Arrived within 100 m of the hospital',
    icon: MapPin,
  },
  {
    key: 'completed',
    title: 'Donation completed',
    subtitle: 'Donation recorded and live session closed',
    icon: Check,
  },
];

const STATUS_INDEX = {
  accepted: 1,
  on_the_way: 2,
  arrived: 3,
  completed: 4,
};

export function TrackingTimeline({ request, session }) {
  const isCancelled =
    session?.status === 'cancelled' ||
    request?.status === 'Cancelled' ||
    request?.status === 'Rejected';

  const isFulfilled = request?.status === 'Fulfilled';
  const currentIndex =
    isFulfilled && !isCancelled
      ? STEPS.length - 1
      : session
        ? STATUS_INDEX[session.status] ?? 1
        : 0;

  const getTimestamp = (key) => {
    if (key === 'request_sent') return request?.createdAt;
    if (!session) return null;
    if (key === 'accepted') return session.accepted_at || session.started_at;
    if (key === 'on_the_way') return session.on_the_way_at;
    if (key === 'arrived') return session.arrived_at;
    if (key === 'completed') return session.ended_at;
    return null;
  };

  return (
    <div className="space-y-4">
      {isCancelled && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <XCircle className="h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-bold">Tracking Session Cancelled</p>
            <p className="text-xs text-red-700">
              This request or tracking session was cancelled. No live location is stored.
            </p>
          </div>
        </div>
      )}

      <ol className="relative space-y-0">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const isCompleted = !isCancelled && index <= currentIndex;
          const isCurrent =
            !isCancelled &&
            !isFulfilled &&
            index === currentIndex &&
            session?.status !== 'completed';
          const ts = getTimestamp(step.key);
          const isLast = index === STEPS.length - 1;

          return (
            <li key={step.key} className="relative flex gap-3.5 pb-6 last:pb-0">
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute left-4 top-8 -ml-px h-[calc(100%-24px)] w-0.5 ${
                    !isCancelled && index < currentIndex ? 'bg-emerald-500' : 'bg-slate-200'
                  }`}
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition ${
                  isCompleted
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : isCurrent
                      ? 'border-[#D62828] bg-red-50 text-[#D62828]'
                      : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                {isCompleted && index < currentIndex ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
                {isCurrent && (
                  <span className="absolute -inset-1 animate-ping rounded-full bg-emerald-400/40" />
                )}
              </div>

              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p
                    className={`text-sm font-bold ${
                      isCompleted ? 'text-[#14213D]' : 'text-slate-400'
                    }`}
                  >
                    {step.title}
                  </p>
                  {ts ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                      <Clock className="h-3 w-3" />
                      {formatDateTime(ts)}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      {isCurrent ? 'In progress' : isCompleted ? 'Completed' : 'Pending'}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{step.subtitle}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
