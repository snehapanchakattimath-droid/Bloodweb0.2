import { z } from 'zod';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

export const createInventorySchema = z
  .object({
    bloodBankId: z.string().trim().min(10, 'Valid blood bank ID is required'),
    bloodGroup: z.enum(BLOOD_GROUPS),
    componentType: z.enum(BLOOD_COMPONENTS),
    unitsAvailable: z.coerce.number().int().min(1, 'Units must be at least 1').max(5000),
    collectionDate: z.string().min(1, 'Collection date is required'),
    expiryDate: z.string().min(1, 'Expiry date is required'),
    batchReferenceId: z.string().trim().min(3).max(60),
  })
  .refine((data) => new Date(data.expiryDate) > new Date(data.collectionDate), {
    message: 'Expiry date must be after collection date',
    path: ['expiryDate'],
  });

export const updateInventorySchema = z.object({
  unitsAvailable: z.coerce.number().int().min(0).max(5000).optional(),
  expiryDate: z.string().optional(),
  stockStatus: z.enum(['available', 'low_stock', 'reserved', 'expired', 'depleted']).optional(),
  reason: z.string().trim().max(300).optional(),
});
