import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { publicService } from '../../services';
import { getApiErrorMessage } from '../../utils/formatters';

const schema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().optional(),
  subject: z.string().trim().min(3, 'Subject is required'),
  message: z.string().trim().min(10, 'Message must be at least 10 characters'),
});

export default function Contact() {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    setError('');
    setSubmitted(false);
    try {
      await publicService.submitContact(values);
      setSubmitted(true);
      reset();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="bg-slate-50 py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#D62828]">
              Contact Support
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-[#14213D]">
              Get in Touch with Bloodweb
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Questions about hospital onboarding, blood bank partnerships, or donor verification?
              Send us a message and our coordination team will respond promptly.
            </p>

            <div className="mt-8 space-y-4">
              <div className="card flex items-center gap-3 p-4">
                <Phone className="h-5 w-5 text-[#D62828]" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">Emergency Coordination</p>
                  <p className="text-sm font-bold text-[#14213D]">+91 9741019351-Bloodweb</p>
                </div>
              </div>
              <div className="card flex items-center gap-3 p-4">
                <Mail className="h-5 w-5 text-[#D62828]" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">Support Email</p>
                  <p className="text-sm font-bold text-[#14213D]">snehapanchakattimath@gmail.com</p>
                </div>
              </div>
              <div className="card flex items-center gap-3 p-4">
                <MapPin className="h-5 w-5 text-[#D62828]" />
                <div>
                  <p className="text-xs font-semibold text-slate-500">Operations Hub</p>
                  <p className="text-sm font-bold text-[#14213D]">Medical Parkway Coordination Center</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6 sm:p-8">
              <h2 className="text-xl font-bold text-[#14213D]">Send a Message</h2>

              {submitted && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>Your message has been saved. Our team will review it shortly.</span>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name *</label>
                  <input {...register('fullName')} className="input-field" placeholder="Your name" />
                  {errors.fullName && (
                    <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Email *</label>
                  <input {...register('email')} className="input-field" placeholder="you@example.com" />
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
                  <input {...register('phone')} className="input-field" placeholder="Optional phone" />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Subject *</label>
                  <input {...register('subject')} className="input-field" placeholder="Inquiry subject" />
                  {errors.subject && (
                    <p className="mt-1 text-xs text-red-600">{errors.subject.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Message *</label>
                <textarea rows={4} {...register('message')} className="input-field" placeholder="How can we help?" />
                {errors.message && (
                  <p className="mt-1 text-xs text-red-600">{errors.message.message}</p>
                )}
              </div>

              <button type="submit" disabled={isSubmitting} className="btn-primary">
                <Send className="h-4 w-4" />
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
