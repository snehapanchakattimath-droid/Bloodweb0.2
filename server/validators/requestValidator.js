import { z } from 'zod';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../utils/bloodCompatibility.js';
import { REQUEST_STATUSES, URGENCY_LEVELS } from '../models/BloodRequest.js';

export const createRequestSchema = z.object({
  patientName: z.string().trim().min(2, 'Patient name is required').max(120),
  bloodGroup: z.enum(BLOOD_GROUPS),
  componentType: z.enum(BLOOD_COMPONENTS),
  requiredUnits: z.coerce.number().int().min(1, 'At least 1 unit required').max(50),
  hospitalName: z.string().trim().min(2, 'Hospital name is required').max(150),
  city: z.string().trim().min(2, 'City is required').max(80),
  requiredDate: z.string().min(1, 'Required date is required'),
  urgencyLevel: z.enum(URGENCY_LEVELS).default('Normal'),
  isEmergency: z.coerce.boolean().optional(),
  contactPhone: z.string().trim().min(7, 'Contact phone is required').max(25),
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
  additionalNotes: z.string().trim().max(600).optional(),
  assignedBloodBankId: z.string().trim().optional(),
});

export const updateRequestStatusSchema = z
  .object({
    status: z.enum(REQUEST_STATUSES),
    rejectionReason: z.string().trim().max(400).optional(),
    assignedBloodBankId: z.string().trim().optional(),
    note: z.string().trim().max(400).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'Rejected' && (!data.rejectionReason || data.rejectionReason.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectionReason'],
        message: 'A rejection reason is required when rejecting a blood request',
      });
    }
  });
