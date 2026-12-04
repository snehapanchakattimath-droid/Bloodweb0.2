import express from 'express';
import { getPublicStats, submitContactMessage } from '../controllers/publicController.js';
import { validate } from '../middleware/validateMiddleware.js';
import { contactMessageSchema } from '../validators/publicValidator.js';

const router = express.Router();

router.get('/stats', getPublicStats);
router.post('/contact', validate(contactMessageSchema), submitContactMessage);

export default router;
