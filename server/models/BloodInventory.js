import mongoose from 'mongoose';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const bloodInventorySchema = new mongoose.Schema(
  {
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
      index: true,
    },
    componentType: {
      type: String,
      enum: BLOOD_COMPONENTS,
      required: true,
      index: true,
    },
    unitsAvailable: {
      type: Number,
      required: true,
      min: 0,
    },
    collectionDate: {
      type: Date,
      required: true,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    batchReferenceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    stockStatus: {
      type: String,
      enum: ['available', 'low_stock', 'reserved', 'expired', 'depleted'],
      default: 'available',
      index: true,
    },
    verified: {
      type: Boolean,
      default: true,
    },
    lastUpdatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

bloodInventorySchema.index({ bloodBankId: 1, bloodGroup: 1, componentType: 1 });
bloodInventorySchema.index({ stockStatus: 1, expiryDate: 1 });

bloodInventorySchema.pre('save', function syncStockStatus(next) {
  const now = new Date();
  if (this.expiryDate <= now) {
    this.stockStatus = 'expired';
  } else if (this.unitsAvailable <= 0) {
    this.stockStatus = 'depleted';
  } else if (this.stockStatus !== 'reserved') {
    this.stockStatus = this.unitsAvailable <= 5 ? 'low_stock' : 'available';
  }
  next();
});

export const BloodInventory = mongoose.model('BloodInventory', bloodInventorySchema);
