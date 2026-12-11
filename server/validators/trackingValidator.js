import { z } from 'zod';

export const updateLocationSchema = z.object({
  lat: z
    .number({ invalid_type_error: 'Latitude must be a finite number.' })
    .finite('Latitude must be finite.')
    .min(-90, 'Latitude must be between -90 and 90.')
    .max(90, 'Latitude must be between -90 and 90.'),
  lng: z
    .number({ invalid_type_error: 'Longitude must be a finite number.' })
    .finite('Longitude must be finite.')
    .min(-180, 'Longitude must be between -180 and 180.')
    .max(180, 'Longitude must be between -180 and 180.'),
});

export const updateTrackingStatusSchema = z.object({
  status: z.enum(['on_the_way', 'arrived', 'completed', 'cancelled']),
});

export const updateSharingSchema = z.object({
  sharing: z.boolean(),
  permissionChoice: z.enum(['shared', 'declined', 'revoked', 'browser_denied']).optional(),
});
