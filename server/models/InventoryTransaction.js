import mongoose from 'mongoose';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const inventoryTransactionSchema = new mongoose.Schema(
  {
    inventoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodInventory',
      required: true,
      index: true,
    },
    bloodBankId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodBank',
      required: true,
      index: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    componentType: {
      type: String,
      enum: BLOOD_COMPONENTS,
      required: true,
    },
    transactionType: {
      type: String,
      enum: ['stock_in', 'issue', 'adjustment', 'expired_removal', 'reservation'],
      required: true,
      index: true,
    },
    unitsChanged: {
      type: Number,
      required: true,
    },
    previousUnits: {
      type: Number,
      required: true,
      min: 0,
    },
    newUnits: {
      type: Number,
      required: true,
      min: 0,
    },
    relatedRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  {
    timestamps: true,
  }
);

inventoryTransactionSchema.index({ bloodBankId: 1, createdAt: -1 });

export const InventoryTransaction = mongoose.model('InventoryTransaction', inventoryTransactionSchema);
