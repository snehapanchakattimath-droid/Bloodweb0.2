import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, FileUp, ShieldAlert, UserPlus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { BLOOD_GROUPS, ROLE_DASHBOARD_PATHS } from '../../utils/constants';
import { getApiErrorMessage } from '../../utils/formatters';

const schema = z
  .object({
    role: z.enum(['donor', 'patient', 'hospital']),
    fullName: z.string().trim().min(2, 'Full name is required'),
    email: z.string().trim().email('Valid email is required'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Must contain a letter')
      .regex(/[0-9]/, 'Must contain a number'),
    phone: z.string().trim().min(7, 'Phone number is required'),
    city: z.string().trim().min(2, 'City is required'),
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    age: z.coerce.number().int().min(18).max(65).optional(),
    address: z.string().trim().optional(),
    consentToShareContact: z.boolean().optional(),
    disclaimerAccepted: z.boolean().optional(),
    hospitalName: z.string().trim().optional(),
    registrationNumber: z.string().trim().optional(),
    hospitalType: z.enum(['government', 'private', 'trust', 'clinic']).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'donor') {
      if (!data.bloodGroup) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['bloodGroup'], message: 'Blood group required' });
      }
      if (!data.gender) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['gender'], message: 'Gender required' });
      }
      if (!data.age || data.age < 18 || data.age > 65) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['age'], message: 'Age (18-65) required' });
      }
      if (!data.disclaimerAccepted) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['disclaimerAccepted'],
          message: 'Please acknowledge the medical screening requirement',
        });
      }
    }
    if (data.role === 'hospital') {
      if (!data.hospitalName || data.hospitalName.length < 2) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['hospitalName'], message: 'Hospital name required' });
      }
      if (!data.registrationNumber || data.registrationNumber.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['registrationNumber'],
          message: 'Registration number required',
        });
      }
      if (!data.address || data.address.length < 4) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['address'], message: 'Hospital address required' });
      }
    }
  });

export default function Register() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = ['donor', 'patient', 'hospital'].includes(searchParams.get('role'))
    ? searchParams.get('role')
    : 'donor';

  const [error, setError] = useState('');
  const [docFile, setDocFile] = useState(null);

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      role: initialRole,
      bloodGroup: 'O+',
      gender: 'male',
      age: 25,
      hospitalType: 'private',
      consentToShareContact: false,
      disclaimerAccepted: false,
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values) => {
    setError('');
    try {
      let payload = values;
      if (docFile) {
        const fd = new FormData();
        Object.entries(values).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') fd.append(k, String(v));
        });
        fd.append('document', docFile);
        payload = fd;
      }

      const user = await registerAccount(payload);
      navigate(ROLE_DASHBOARD_PATHS[user.role] || '/', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Registration failed.'));
    }
  };

  return (
    <div className="bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <div className="card p-6 sm:p-8">
          <div className="text-center">
            <h1 className="font-display text-2xl font-extrabold text-[#14213D] sm:text-3xl">
              Create Your Bloodweb Account
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Select your role to unlock the right tools and dashboard.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
            {[
              { id: 'donor', label: 'Donor' },
              { id: 'patient', label: 'Patient' },
              { id: 'hospital', label: 'Hospital' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setValue('role', tab.id)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  selectedRole === tab.id
                    ? 'bg-white text-[#D62828] shadow-sm'
                    : 'text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {selectedRole === 'hospital' ? 'Contact Person Name *' : 'Full Name *'}
                </label>
                <input {...register('fullName')} className="input-field" placeholder="Full name" />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email *</label>
                <input type="email" {...register('email')} className="input-field" placeholder="you@example.com" />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Password *</label>
                <input type="password" {...register('password')} className="input-field" placeholder="Min 8 chars, letter & number" />
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Phone *</label>
                <input {...register('phone')} className="input-field" placeholder="+1-555-0100" />
                {errors.phone && (
                  <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">City *</label>
                <input {...register('city')} className="input-field" placeholder="e.g. Austin" />
                {errors.city && (
                  <p className="mt-1 text-xs text-red-600">{errors.city.message}</p>
                )}
              </div>

              {selectedRole !== 'hospital' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Blood Group {selectedRole === 'donor' ? '*' : '(Optional)'}
                  </label>
                  <select {...register('bloodGroup')} className="input-field">
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                  {errors.bloodGroup && (
                    <p className="mt-1 text-xs text-red-600">{errors.bloodGroup.message}</p>
                  )}
                </div>
              )}
            </div>

            {selectedRole === 'donor' && (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Age (18–65) *</label>
                    <input type="number" min={18} max={65} {...register('age')} className="input-field" />
                    {errors.age && <p className="mt-1 text-xs text-red-600">{errors.age.message}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Gender *</label>
                    <select {...register('gender')} className="input-field">
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    {errors.gender && (
                      <p className="mt-1 text-xs text-red-600">{errors.gender.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Street Address (Protected)</label>
                  <input {...register('address')} className="input-field" placeholder="Private address (not publicly shared)" />
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-700">
                  <input type="checkbox" {...register('consentToShareContact')} className="mt-0.5 rounded" />
                  <span>
                    Allow verified blood banks/accepted requests to view my contact info (off by default for privacy).
                  </span>
                </label>

                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <label className="flex items-start gap-2">
                      <input type="checkbox" {...register('disclaimerAccepted')} className="mt-0.5 rounded" />
                      <span>
                        I understand that registration does not guarantee medical eligibility; qualified screening at a licensed blood bank is required prior to donation.
                      </span>
                    </label>
                  </div>
                  {errors.disclaimerAccepted && (
                    <p className="mt-1 text-xs font-semibold text-red-600">
                      {errors.disclaimerAccepted.message}
                    </p>
                  )}
                </div>
              </div>
            )}

            {selectedRole === 'hospital' && (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Hospital Name *</label>
                    <input {...register('hospitalName')} className="input-field" placeholder="Medical facility name" />
                    {errors.hospitalName && (
                      <p className="mt-1 text-xs text-red-600">{errors.hospitalName.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Registration / License No. *</label>
                    <input {...register('registrationNumber')} className="input-field" placeholder="Official facility registration #" />
                    {errors.registrationNumber && (
                      <p className="mt-1 text-xs text-red-600">{errors.registrationNumber.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Hospital Type</label>
                    <select {...register('hospitalType')} className="input-field">
                      <option value="private">Private</option>
                      <option value="government">Government</option>
                      <option value="trust">Trust / Non-profit</option>
                      <option value="clinic">Specialty Clinic</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Address *</label>
                    <input {...register('address')} className="input-field" placeholder="Hospital street address" />
                    {errors.address && (
                      <p className="mt-1 text-xs text-red-600">{errors.address.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Accreditation / License Document (Optional PDF/Image)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs text-slate-600">
                    <FileUp className="h-4 w-4 text-[#D62828]" />
                    <span>{docFile ? docFile.name : 'Upload hospital verification document'}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>
            )}

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
              <UserPlus className="h-4 w-4" />
              {isSubmitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#D62828] hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
