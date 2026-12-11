import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { requestService } from '../services';
import { formatDateTime, getApiErrorMessage } from '../utils/formatters';

export function RequestSmsPanel({ request }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState('both');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [logs, setLogs] = useState([]);

  const loadLogs = async () => {
    try {
      const data = await requestService.getSmsLogs(request._id);
      setLogs(data.smsLogs || []);
    } catch {
      // ignore log fetch failure
    }
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    setError('');
    setFeedback('');
    if (next) loadLogs();
  };

  const handleSend = async () => {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await requestService.sendSms(request._id, {
        target,
        ...(message.trim() ? { message: message.trim() } : {}),
      });
      setFeedback(res.message || 'SMS alert dispatched.');
      setMessage('');
      await loadLogs();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleToggle}
        className="btn-outline py-1.5 px-3 text-xs"
      >
        <MessageSquare className="h-3.5 w-3.5" />
        {open ? 'Hide SMS Panel' : 'Send SMS (Patient / Donor)'}
      </button>

      {open && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          {error && <p className="mb-2 text-xs font-medium text-red-600">{error}</p>}
          {feedback && <p className="mb-2 text-xs font-medium text-emerald-700">{feedback}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-slate-700">Send SMS to:</label>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="input-field max-w-xs py-1.5 text-xs"
            >
              <option value="both">Patient &amp; Matched Donors</option>
              <option value="patient">Patient Only ({request.contactPhone})</option>
              <option value="donors">Matched Donors Only</option>
            </select>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Optional custom SMS message (leave blank for standard alert)"
              className="input-field flex-1 py-2 text-xs"
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleSend}
              className="btn-primary shrink-0 py-2 px-4 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              {busy ? 'Sending...' : 'Dispatch SMS'}
            </button>
          </div>

          {logs.length > 0 && (
            <div className="mt-4 border-t border-slate-200 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Recent SMS Log ({logs.length})
              </p>
              <ul className="max-h-36 space-y-1.5 overflow-y-auto text-xs">
                {logs.map((log) => (
                  <li
                    key={log._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2"
                  >
                    <div>
                      <span className="font-semibold capitalize text-[#14213D]">
                        {log.recipientRole}
                      </span>{' '}
                      <span className="text-slate-500">({log.phoneNumber})</span>
                      <p className="text-[11px] text-slate-600">{log.message}</p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          log.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-700'
                            : log.status === 'failed'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {log.status} ({log.provider})
                      </span>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {formatDateTime(log.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
