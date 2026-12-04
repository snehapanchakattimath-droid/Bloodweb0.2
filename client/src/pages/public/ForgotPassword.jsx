import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { authService } from '../../services';
import { getApiErrorMessage } from '../../utils/formatters';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await authService.forgotPassword(email);
      setResult(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center bg-slate-50 px-4 py-12">
      <div className="card w-full max-w-md p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#14213D]/10 text-[#14213D]">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-[#14213D]">
          Reset Your Password
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enter your registered email to receive a password reset token.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {result ? (
          <div className="mt-5 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span>Reset Instructions Ready</span>
            </div>
            <p className="text-xs">
              If an account exists for <strong>{email}</strong>, a reset token has been generated.
            </p>
            {result.resetToken && (
              <div className="rounded-lg bg-white p-3 text-xs">
                <p className="font-semibold text-slate-700">Development Reset Token:</p>
                <code className="mt-1 block break-all text-[#D62828]">{result.resetToken}</code>
                <Link
                  to={`/reset-password?token=${encodeURIComponent(result.resetToken)}`}
                  className="btn-primary mt-3 w-full py-2 text-xs"
                >
                  Proceed to Reset Password
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="you@example.com"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Generating...' : 'Send Reset Instructions'}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-slate-500">
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-[#D62828] hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
