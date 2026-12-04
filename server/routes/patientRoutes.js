import express from 'express';
import {
  getPatientOverview,
  getPatientProfile,
  updatePatientProfile,
} from '../controllers/patientController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { updatePatientProfileSchema } from '../validators/patientValidator.js';

const router = express.Router();

router.use(protect, authorizeRoles('patient'));

router.get('/overview', getPatientOverview);
router.get('/profile', getPatientProfile);
router.put('/profile', validate(updatePatientProfileSchema), updatePatientProfile);

export default router;
