import express from 'express';
import {
  createInventory,
  deleteInventory,
  listInventory,
  listInventoryTransactions,
  searchSmartInventory,
  updateInventory,
} from '../controllers/inventoryController.js';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createInventorySchema, updateInventorySchema } from '../validators/inventoryValidator.js';

const router = express.Router();

router.get('/search', optionalAuth, searchSmartInventory);
router.get(
  '/transactions',
  protect,
  authorizeRoles('admin', 'hospital'),
  listInventoryTransactions
);
router.get('/', protect, listInventory);
router.post(
  '/',
  protect,
  authorizeRoles('admin', 'hospital'),
  validate(createInventorySchema),
  createInventory
);
router.put(
  '/:id',
  protect,
  authorizeRoles('admin', 'hospital'),
  validate(updateInventorySchema),
  updateInventory
);
router.delete('/:id', protect, authorizeRoles('admin', 'hospital'), deleteInventory);

export default router;
