import express from 'express';
import {
  getTrackingSession,
  patchTrackingSharing,
  patchTrackingStatus,
  postTrackingLocation,
} from '../controllers/trackingController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  updateLocationSchema,
  updateSharingSchema,
  updateTrackingStatusSchema,
} from '../validators/trackingValidator.js';

const router = express.Router();

router.use(protect);

router.get('/:id', authorizeRoles('donor', 'patient', 'hospital'), getTrackingSession);
router.post(
  '/:id/location',
  authorizeRoles('donor'),
  validate(updateLocationSchema),
  postTrackingLocation
);
router.patch(
  '/:id/status',
  authorizeRoles('donor', 'patient', 'hospital'),
  validate(updateTrackingStatusSchema),
  patchTrackingStatus
);
router.patch(
  '/:id/sharing',
  authorizeRoles('donor'),
  validate(updateSharingSchema),
  patchTrackingSharing
);

export default router;
