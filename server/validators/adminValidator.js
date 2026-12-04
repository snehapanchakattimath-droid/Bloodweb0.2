import { z } from 'zod';

export const updateUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'pending']).optional(),
  isVerified: z.boolean().optional(),
  role: z.enum(['donor', 'patient', 'hospital', 'admin']).optional(),
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(25).optional(),
  city: z.string().trim().max(80).optional(),
});

export const verifyHospitalSchema = z
  .object({
    verificationStatus: z.enum(['pending', 'verified', 'rejected']),
    verificationNotes: z.string().trim().max(400).optional(),
    linkedBloodBankId: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.verificationStatus === 'rejected' && (!data.verificationNotes || data.verificationNotes.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verificationNotes'],
        message: 'Rejection notes are required when rejecting a hospital',
      });
    }
  });

export const updateDonorEligibilitySchema = z.object({
  screeningStatus: z.enum(['pending_screening', 'eligible', 'temporarily_deferred', 'ineligible']),
  screeningNotes: z.string().trim().max(500).optional(),
  availabilityStatus: z.enum(['available', 'unavailable', 'recently_donated']).optional(),
});

export const createBloodBankSchema = z.object({
  name: z.string().trim().min(2).max(150),
  licenseNumber: z.string().trim().min(3).max(80),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(25),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(4).max(250),
  operatingHours: z.string().trim().max(120).optional(),
  isVerified: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  hospitalId: z.string().trim().optional(),
});

export const recordDonationSchema = z.object({
  donorProfileId: z.string().trim().min(10),
  bloodBankId: z.string().trim().min(10),
  bloodRequestId: z.string().trim().optional(),
  componentType: z.enum(['Whole Blood', 'Packed Red Blood Cells', 'Platelets', 'Plasma']).default('Whole Blood'),
  unitsDonated: z.coerce.number().int().min(1).max(4).default(1),
  donationDate: z.string().optional(),
  notes: z.string().trim().max(400).optional(),
});
