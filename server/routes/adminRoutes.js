import express from 'express';
import {
  getDashboard,
  getReports,
  listAdminDonors,
  listAdminHospitals,
  listContactMessages,
  listUsers,
  recordDonation,
  updateDonorEligibility,
  updateUserStatus,
  verifyHospital,
} from '../controllers/adminController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  recordDonationSchema,
  updateDonorEligibilitySchema,
  updateUserStatusSchema,
  verifyHospitalSchema,
} from '../validators/adminValidator.js';

const router = express.Router();

router.use(protect, authorizeRoles('admin'));

router.get('/dashboard', getDashboard);
router.get('/users', listUsers);
router.patch('/users/:id/status', validate(updateUserStatusSchema), updateUserStatus);
router.get('/donors', listAdminDonors);
router.patch('/donors/:id/eligibility', validate(updateDonorEligibilitySchema), updateDonorEligibility);
router.post('/donations', validate(recordDonationSchema), recordDonation);
router.get('/hospitals', listAdminHospitals);
router.patch('/hospitals/:id/verify', validate(verifyHospitalSchema), verifyHospital);
router.get('/reports', getReports);
router.get('/contact-messages', listContactMessages);

export default router;
