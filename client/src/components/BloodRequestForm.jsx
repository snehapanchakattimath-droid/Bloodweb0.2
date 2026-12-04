import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, FileUp, Siren } from 'lucide-react';
import { requestService } from '../services';
import { BLOOD_COMPONENTS, BLOOD_GROUPS, URGENCY_LEVELS } from '../utils/constants';
import { getApiErrorMessage } from '../utils/formatters';

const schema = z.object({
  patientName: z.string().trim().min(2, 'Patient name is required'),
  bloodGroup: z.enum(BLOOD_GROUPS, { required_error: 'Select a blood group' }),
  componentType: z.enum(BLOOD_COMPONENTS),
  requiredUnits: z.coerce.number().int().min(1).max(50),
  hospitalName: z.string().trim().min(2, 'Hospital name is required'),
  city: z.string().trim().min(2, 'City is required'),
  requiredDate: z.string().min(1, 'Required date is needed'),
  urgencyLevel: z.enum(URGENCY_LEVELS),
  contactPhone: z.string().trim().min(7, 'Contact phone is required'),
  contactEmail: z.string().trim().email('Invalid email').optional().or(z.literal('')),
  additionalNotes: z.string().trim().max(600).optional(),
});

export function BloodRequestForm({
  defaultValues = {},
  isEmergencyDefault = false,
  onSuccess,
}) {
  const [serverError, setServerError] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);
  const [file, setFile] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      patientName: defaultValues.patientName || '',
      bloodGroup: defaultValues.bloodGroup || 'O+',
      componentType: defaultValues.componentType || 'Packed Red Blood Cells',
      requiredUnits: defaultValues.requiredUnits || 1,
      hospitalName: defaultValues.hospitalName || '',
      city: defaultValues.city || '',
      requiredDate:
        defaultValues.requiredDate || new Date().toISOString().slice(0, 10),
      urgencyLevel: defaultValues.urgencyLevel || (isEmergencyDefault ? 'Critical' : 'Normal'),
      contactPhone: defaultValues.contactPhone || '',
      contactEmail: defaultValues.contactEmail || '',
      additionalNotes: '',
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    setSuccessInfo(null);
    try {
      const formData = new FormData();
      Object.entries(values).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          formData.append(k, String(v));
        }
      });
      formData.append(
        'isEmergency',
        String(values.urgencyLevel === 'Critical' || values.urgencyLevel === 'Urgent' || isEmergencyDefault)
      );
      if (file) {
        formData.append('prescriptionDocument', file);
      }

      const result = await requestService.create(formData);
      setSuccessInfo(result);
      reset();
      setFile(null);
      if (onSuccess) onSuccess(result);
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Unable to submit blood request.'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5 p-6">
      {serverError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      {successInfo && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span>Request Submitted: {successInfo.bloodRequest?.requestCode}</span>
          </div>
          <p className="mt-1 text-xs">
            Matched verified blood banks: {successInfo.matchedInventoryCount} | Matching donors
            notified: {successInfo.notifiedDonorsCount}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Patient Name *</label>
          <input {...register('patientName')} className="input-field" placeholder="Full name of patient" />
          {errors.patientName && (
            <p className="mt-1 text-xs text-red-600">{errors.patientName.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Blood Group *</label>
          <select {...register('bloodGroup')} className="input-field">
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Blood Component *</label>
          <select {...register('componentType')} className="input-field">
            {BLOOD_COMPONENTS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Required Units *</label>
          <input type="number" min={1} max={50} {...register('requiredUnits')} className="input-field" />
          {errors.requiredUnits && (
            <p className="mt-1 text-xs text-red-600">{errors.requiredUnits.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Hospital Name *</label>
          <input {...register('hospitalName')} className="input-field" placeholder="Admitting hospital" />
          {errors.hospitalName && (
            <p className="mt-1 text-xs text-red-600">{errors.hospitalName.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">City *</label>
          <input {...register('city')} className="input-field" placeholder="e.g. Austin" />
          {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Required Date *</label>
          <input type="date" {...register('requiredDate')} className="input-field" />
          {errors.requiredDate && (
            <p className="mt-1 text-xs text-red-600">{errors.requiredDate.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Urgency Level *</label>
          <select {...register('urgencyLevel')} className="input-field">
            {URGENCY_LEVELS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Contact Phone *</label>
          <input {...register('contactPhone')} className="input-field" placeholder="+1-555-0100" />
          {errors.contactPhone && (
            <p className="mt-1 text-xs text-red-600">{errors.contactPhone.message}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Contact Email</label>
          <input {...register('contactEmail')} className="input-field" placeholder="Optional email" />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Medical Requisition / Prescription (Optional PDF/Image, max 5MB)
        </label>
        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 hover:border-[#D62828]">
          <FileUp className="h-4 w-4 text-[#D62828]" />
          <span>{file ? file.name : 'Choose a requisition or hospital slip to attach'}</span>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">Additional Notes</label>
        <textarea
          rows={3}
          {...register('additionalNotes')}
          className="input-field"
          placeholder="Ward number, clinical notes, or special component instructions..."
        />
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={isSubmitting} className="btn-primary">
          <Siren className="h-4 w-4" />
          {isSubmitting ? 'Submitting Request...' : 'Submit Blood Request'}
        </button>
      </div>
    </form>
  );
}
