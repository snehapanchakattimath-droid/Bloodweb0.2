import express from 'express';
import { uploadDocument } from '../config/multer.js';
import {
  addHospitalStaff,
  getHospitalOverview,
  getHospitalProfile,
  registerHospitalProfile,
  removeHospitalStaff,
  toggleHospitalStaffStatus,
  updateHospitalProfile,
} from '../controllers/hospitalController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  hospitalRegisterProfileSchema,
  hospitalStaffSchema,
  hospitalUpdateProfileSchema,
} from '../validators/hospitalValidator.js';

const router = express.Router();

router.use(protect, authorizeRoles('hospital'));

router.post(
  '/register',
  uploadDocument.single('licenseDocument'),
  validate(hospitalRegisterProfileSchema),
  registerHospitalProfile
);
router.get('/overview', getHospitalOverview);
router.get('/profile', getHospitalProfile);
router.put(
  '/profile',
  uploadDocument.single('licenseDocument'),
  validate(hospitalUpdateProfileSchema),
  updateHospitalProfile
);
router.post('/staff', validate(hospitalStaffSchema), addHospitalStaff);
router.patch('/staff/:staffId', toggleHospitalStaffStatus);
router.delete('/staff/:staffId', removeHospitalStaff);

export default router;
