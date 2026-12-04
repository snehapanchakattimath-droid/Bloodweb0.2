import express from 'express';
import {
  getDonorById,
  getDonorHistory,
  getDonorIncomingRequests,
  getMyDonorProfile,
  listDonors,
  respondToBloodRequest,
  updateDonorAvailability,
  updateDonorProfile,
} from '../controllers/donorController.js';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  respondToRequestSchema,
  updateAvailabilitySchema,
  updateDonorProfileSchema,
} from '../validators/donorValidator.js';

const router = express.Router();

router.get('/', optionalAuth, listDonors);
router.get('/me', protect, authorizeRoles('donor'), getMyDonorProfile);
router.get('/history', protect, authorizeRoles('donor'), getDonorHistory);
router.get('/requests', protect, authorizeRoles('donor'), getDonorIncomingRequests);
router.post(
  '/requests/:requestId/respond',
  protect,
  authorizeRoles('donor'),
  validate(respondToRequestSchema),
  respondToBloodRequest
);
router.put('/profile', protect, authorizeRoles('donor'), validate(updateDonorProfileSchema), updateDonorProfile);
router.patch(
  '/availability',
  protect,
  authorizeRoles('donor'),
  validate(updateAvailabilitySchema),
  updateDonorAvailability
);
router.get('/:id', protect, getDonorById);

export default router;
