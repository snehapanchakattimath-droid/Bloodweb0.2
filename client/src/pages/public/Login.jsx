import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Droplet, LogIn } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ROLE_DASHBOARD_PATHS } from '../../utils/constants';
import { getApiErrorMessage } from '../../utils/formatters';

const schema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const DEMO_ACCOUNTS = [
  { label: 'Donor Demo', email: 'donor@bloodweb.demo' },
  { label: 'Patient Demo', email: 'patient@bloodweb.demo' },
  { label: 'Hospital Demo', email: 'hospital@bloodweb.demo' },
  { label: 'Admin Demo', email: 'admin@bloodweb.demo' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setError('');
    try {
      const user = await login(values);
      const fromPath = location.state?.from?.pathname;
      const roleHome = ROLE_DASHBOARD_PATHS[user.role] || '/';
      const isDifferentRoleDashboard =
        fromPath?.startsWith('/dashboard/') && !fromPath.startsWith(roleHome);
      navigate(fromPath && !isDifferentRoleDashboard ? fromPath : roleHome, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="card p-8">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#D62828] text-white shadow-sm">
              <Droplet className="h-6 w-6 fill-current" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-extrabold text-[#14213D]">
              Sign in to Bloodweb
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Access your Donor, Patient, Hospital, or Admin portal
            </p>
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                {...register('email')}
                className="input-field"
                placeholder="you@example.com"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#D62828] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                {...register('password')}
                className="input-field"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
              <LogIn className="h-4 w-4" />
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Fill Seeded Demo Accounts
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setValue('email', acc.email);
                    setValue('password', 'Bloodweb@2026');
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-[#14213D] transition hover:border-[#D62828]/40 hover:bg-red-50/40"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-semibold text-[#D62828] hover:underline">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
