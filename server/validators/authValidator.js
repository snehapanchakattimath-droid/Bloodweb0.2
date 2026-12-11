import { z } from 'zod';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const booleanFromForm = z.preprocess((val) => {
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0' || normalized === '') return false;
  }
  return val;
}, z.boolean());

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100)
      .regex(/[A-Za-z]/, 'Password must include a letter')
      .regex(/[0-9]/, 'Password must include a number'),
    role: z.enum(['donor', 'patient', 'hospital']).default('patient'),
    phone: z.string().trim().min(7, 'Valid phone number is required').max(25),
    city: z.string().trim().min(2, 'City is required').max(80),

    // Optional donor fields
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    gender: z.enum(['male', 'female', 'other']).optional(),
    age: z.coerce.number().int().min(18, 'Donors must be at least 18 years old').max(65).optional(),
    dateOfBirth: z.string().optional(),
    address: z.string().trim().max(250).optional(),
    consentToShareContact: booleanFromForm.optional(),
    disclaimerAccepted: booleanFromForm.optional(),

    // Optional hospital fields
    hospitalName: z.string().trim().min(2).max(150).optional(),
    registrationNumber: z.string().trim().min(3).max(80).optional(),
    hospitalType: z.enum(['government', 'private', 'trust', 'clinic']).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'donor') {
      if (!data.bloodGroup) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['bloodGroup'],
          message: 'Blood group is required for donor registration',
        });
      }
      if (!data.gender) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['gender'],
          message: 'Gender is required for donor registration',
        });
      }
      if (!data.age && !data.dateOfBirth) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['age'],
          message: 'Age or date of birth is required for donor registration',
        });
      }
    }

    if (data.role === 'hospital') {
      if (!data.hospitalName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['hospitalName'],
          message: 'Hospital name is required for hospital registration',
        });
      }
      if (!data.registrationNumber) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['registrationNumber'],
          message: 'Hospital registration number is required',
        });
      }
      if (!data.address) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['address'],
          message: 'Hospital address is required',
        });
      }
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100)
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  city: z.string().trim().min(2).max(80).optional(),
});
