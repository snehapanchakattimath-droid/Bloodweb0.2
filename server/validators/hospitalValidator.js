import { z } from 'zod';

export const hospitalRegisterProfileSchema = z.object({
  hospitalName: z.string().trim().min(2).max(150),
  registrationNumber: z.string().trim().min(3).max(80),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(25),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(4).max(250),
  hospitalType: z.enum(['government', 'private', 'trust', 'clinic']).default('private'),
});

export const hospitalUpdateProfileSchema = z.object({
  hospitalName: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  address: z.string().trim().min(4).max(250).optional(),
  hospitalType: z.enum(['government', 'private', 'trust', 'clinic']).optional(),
});

export const hospitalStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  roleTitle: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().max(25).optional(),
  licenseId: z.string().trim().max(60).optional(),
});
