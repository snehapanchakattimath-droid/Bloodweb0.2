import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { Hospital } from '../models/Hospital.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { runInTransaction } from '../utils/dbTransaction.js';
import { createBulkNotifications } from './notificationService.js';

export async function syncExpiredInventory() {
  const now = new Date();
  await BloodInventory.updateMany(
    {
      expiryDate: { $lte: now },
      stockStatus: { $ne: 'expired' },
    },
    {
      $set: { stockStatus: 'expired' },
    }
  );
}

export async function verifyInventoryWritePermission(user, bloodBankId) {
  if (user.role === 'admin') {
    const bank = await BloodBank.findById(bloodBankId);
    if (!bank) throw new ApiError(404, 'Blood bank not found');
    return bank;
  }

  if (user.role === 'hospital') {
    const hospital = await Hospital.findOne({ userId: user._id });
    if (!hospital || hospital.verificationStatus !== 'verified') {
      throw new ApiError(403, 'Only verified hospitals with an authorized blood bank can manage stock');
    }
    const bank = await BloodBank.findById(bloodBankId);
    if (!bank) throw new ApiError(404, 'Blood bank not found');

    const isLinked =
      (bank.hospitalId && String(bank.hospitalId) === String(hospital._id)) ||
      (hospital.linkedBloodBankId && String(hospital.linkedBloodBankId) === String(bank._id));

    if (!isLinked || !bank.isVerified) {
      throw new ApiError(403, 'You are not authorized to manage inventory for this blood bank');
    }
    return bank;
  }

  throw new ApiError(403, 'You do not have permission to modify blood inventory');
}

async function notifyLowStockIfNeeded(inventoryItem, bank) {
  if (inventoryItem.unitsAvailable > 5 || inventoryItem.stockStatus === 'expired') return;

  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
  const recipients = admins.map((a) => ({
    recipientUserId: a._id,
    type: 'shortage_alert',
    title: `Low Stock Alert: ${inventoryItem.bloodGroup} (${inventoryItem.componentType})`,
    message: `${bank.name} (${bank.city}) has ${inventoryItem.unitsAvailable} units remaining for batch ${inventoryItem.batchReferenceId}.`,
    relatedModel: 'BloodInventory',
    relatedId: inventoryItem._id,
    priority: inventoryItem.unitsAvailable === 0 ? 'critical' : 'high',
  }));

  await createBulkNotifications(recipients);
}

export async function addInventoryStock({ data, user }) {
  const bank = await verifyInventoryWritePermission(user, data.bloodBankId);

  const created = await runInTransaction(async (session) => {
    const opts = session ? { session } : {};
    const [item] = await BloodInventory.create(
      [
        {
          bloodBankId: bank._id,
          bloodGroup: data.bloodGroup,
          componentType: data.componentType,
          unitsAvailable: data.unitsAvailable,
          collectionDate: new Date(data.collectionDate),
          expiryDate: new Date(data.expiryDate),
          batchReferenceId: data.batchReferenceId,
          verified: bank.isVerified,
          lastUpdatedBy: user._id,
        },
      ],
      opts
    );

    await InventoryTransaction.create(
      [
        {
          inventoryId: item._id,
          bloodBankId: bank._id,
          bloodGroup: item.bloodGroup,
          componentType: item.componentType,
          transactionType: 'stock_in',
          unitsChanged: item.unitsAvailable,
          previousUnits: 0,
          newUnits: item.unitsAvailable,
          performedBy: user._id,
          reason: 'Initial batch stock entry',
        },
      ],
      opts
    );

    return item;
  });

  await notifyLowStockIfNeeded(created, bank);
  return created;
}

export async function updateInventoryStock({ inventoryId, updates, user }) {
  const existing = await BloodInventory.findById(inventoryId);
  if (!existing) {
    throw new ApiError(404, 'Inventory record not found');
  }

  const bank = await verifyInventoryWritePermission(user, existing.bloodBankId);

  const updated = await runInTransaction(async (session) => {
    const query = BloodInventory.findById(inventoryId);
    if (session) query.session(session);
    const item = await query;
    if (!item) throw new ApiError(404, 'Inventory record not found');

    const previousUnits = item.unitsAvailable;

    if (typeof updates.unitsAvailable === 'number') {
      item.unitsAvailable = updates.unitsAvailable;
    }
    if (updates.expiryDate) {
      item.expiryDate = new Date(updates.expiryDate);
    }
    if (updates.stockStatus) {
      item.stockStatus = updates.stockStatus;
    }
    item.lastUpdatedBy = user._id;

    await item.save(session ? { session } : undefined);

    const unitsChanged = item.unitsAvailable - previousUnits;
    await InventoryTransaction.create(
      [
        {
          inventoryId: item._id,
          bloodBankId: item.bloodBankId,
          bloodGroup: item.bloodGroup,
          componentType: item.componentType,
          transactionType: item.stockStatus === 'expired' ? 'expired_removal' : 'adjustment',
          unitsChanged,
          previousUnits,
          newUnits: item.unitsAvailable,
          performedBy: user._id,
          reason: updates.reason || 'Inventory record updated',
        },
      ],
      session ? { session } : {}
    );

    return item;
  });

  await notifyLowStockIfNeeded(updated, bank);
  return updated;
}

export async function deleteInventoryStock({ inventoryId, user }) {
  const existing = await BloodInventory.findById(inventoryId);
  if (!existing) {
    throw new ApiError(404, 'Inventory record not found');
  }

  await verifyInventoryWritePermission(user, existing.bloodBankId);

  await runInTransaction(async (session) => {
    const opts = session ? { session } : {};
    await InventoryTransaction.create(
      [
        {
          inventoryId: existing._id,
          bloodBankId: existing.bloodBankId,
          bloodGroup: existing.bloodGroup,
          componentType: existing.componentType,
          transactionType: existing.expiryDate <= new Date() ? 'expired_removal' : 'adjustment',
          unitsChanged: -existing.unitsAvailable,
          previousUnits: existing.unitsAvailable,
          newUnits: 0,
          performedBy: user._id,
          reason:
            existing.expiryDate <= new Date()
              ? 'Removed expired blood stock'
              : 'Inventory batch removed by authorized staff',
        },
      ],
      opts
    );

    await BloodInventory.deleteOne({ _id: existing._id }, opts);
  });

  return { deletedId: existing._id };
}
