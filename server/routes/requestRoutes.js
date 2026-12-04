import express from 'express';
import { uploadDocument } from '../config/multer.js';
import {
  createRequest,
  getRequestById,
  listRequests,
  patchCancelRequest,
  patchRequestStatus,
} from '../controllers/requestController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createRequestSchema, updateRequestStatusSchema } from '../validators/requestValidator.js';

const router = express.Router();

router.use(protect);

router.post(
  '/',
  authorizeRoles('patient', 'hospital'),
  uploadDocument.single('prescriptionDocument'),
  validate(createRequestSchema),
  createRequest
);
router.get('/', authorizeRoles('patient', 'hospital', 'admin'), listRequests);
router.get('/:id', authorizeRoles('patient', 'hospital', 'admin'), getRequestById);
router.patch(
  '/:id/status',
  authorizeRoles('admin', 'hospital'),
  validate(updateRequestStatusSchema),
  patchRequestStatus
);
router.patch('/:id/cancel', authorizeRoles('patient', 'hospital', 'admin'), patchCancelRequest);

export default router;
