import express from 'express';
import {
  createBloodBank,
  getBloodBankById,
  listBloodBanks,
  updateBloodBank,
} from '../controllers/bloodBankController.js';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createBloodBankSchema } from '../validators/adminValidator.js';

const router = express.Router();

router.get('/', optionalAuth, listBloodBanks);
router.get('/:id', optionalAuth, getBloodBankById);
router.post('/', protect, authorizeRoles('admin'), validate(createBloodBankSchema), createBloodBank);
router.put('/:id', protect, authorizeRoles('admin'), updateBloodBank);

export default router;
