import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const updatePatientProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  address: z.string().trim().max(250).optional(),
  emergencyContactName: z.string().trim().max(100).optional(),
  emergencyContactPhone: z.string().trim().max(25).optional(),
  medicalNotes: z.string().trim().max(600).optional(),
});
