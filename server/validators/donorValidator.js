import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const updateDonorProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  age: z.coerce.number().int().min(18).max(65).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  address: z.string().trim().max(250).optional(),
  consentToShareContact: z.boolean().optional(),
  emergencyNotificationOptIn: z.boolean().optional(),
});

export const updateAvailabilitySchema = z.object({
  availabilityStatus: z.enum(['available', 'unavailable', 'recently_donated']),
});

export const respondToRequestSchema = z.object({
  response: z.enum(['accepted', 'declined']),
  shareContactWithRequester: z.boolean().optional().default(false),
  shareLocation: z.boolean().optional().default(false),
  locationPermissionStatus: z.enum(['shared', 'declined', 'browser_denied']).optional(),
  note: z.string().trim().max(300).optional(),
});
