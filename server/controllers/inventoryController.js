import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { Hospital } from '../models/Hospital.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { ApiError } from '../utils/ApiError.js';
import {
  addInventoryStock,
  deleteInventoryStock,
  syncExpiredInventory,
  updateInventoryStock,
} from '../services/inventoryService.js';
import { findMatchingVerifiedInventory } from '../services/matchingService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { COMPATIBILITY_DISCLAIMER, getCompatibleBloodGroups } from '../utils/bloodCompatibility.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const listInventory = asyncHandler(async (req, res) => {
  await syncExpiredInventory();
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 20, maxLimit: 100 });

  const filter = {};
  if (req.query.bloodGroup) filter.bloodGroup = req.query.bloodGroup;
  if (req.query.componentType) filter.componentType = req.query.componentType;
  if (req.query.stockStatus) filter.stockStatus = req.query.stockStatus;

  let allowedBankIds = null;
  if (req.query.bloodBankId) {
    allowedBankIds = new Set([String(req.query.bloodBankId)]);
  }

  if (req.query.city) {
    const banksInCity = await BloodBank.find({
      city: new RegExp(req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
    })
      .select('_id')
      .lean();
    const cityIds = new Set(banksInCity.map((b) => String(b._id)));
    allowedBankIds = allowedBankIds
      ? new Set([...allowedBankIds].filter((id) => cityIds.has(id)))
      : cityIds;
  }

  // Non-admins only see verified non-expired available/low_stock units on general listing
  if (req.user?.role !== 'admin') {
    const verifiedBanks = await BloodBank.find({ isVerified: true, isActive: true })
      .select('_id')
      .lean();
    const verifiedIds = new Set(verifiedBanks.map((b) => String(b._id)));
    allowedBankIds = allowedBankIds
      ? new Set([...allowedBankIds].filter((id) => verifiedIds.has(id)))
      : verifiedIds;
    filter.verified = true;
    filter.expiryDate = { $gt: new Date() };
    filter.unitsAvailable = { $gt: 0 };
    filter.stockStatus = { $in: ['available', 'low_stock'] };
  }

  if (allowedBankIds !== null) {
    if (allowedBankIds.size === 0) {
      return res.status(200).json({
        success: true,
        data: { inventory: [], pagination: buildPaginationMeta(0, page, limit) },
      });
    }
    filter.bloodBankId = { $in: [...allowedBankIds] };
  }

  const [inventory, total] = await Promise.all([
    BloodInventory.find(filter)
      .populate('bloodBankId', 'name city address phone email isVerified')
      .sort({ expiryDate: 1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    BloodInventory.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      inventory,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const searchSmartInventory = asyncHandler(async (req, res) => {
  await syncExpiredInventory();
  const { bloodGroup, componentType, city, bloodBankId, minUnits, includeCompatible } = req.query;

  const { exactMatches, compatibleMatches } = await findMatchingVerifiedInventory({
    bloodGroup,
    componentType,
    city,
    minUnits: Number(minUnits) || 1,
    includeCompatible: includeCompatible !== 'false',
  });

  const filterByBank = (list) =>
    bloodBankId ? list.filter((item) => String(item.bloodBank._id) === String(bloodBankId)) : list;

  const filteredExact = filterByBank(exactMatches);
  const filteredCompatible = filterByBank(compatibleMatches);

  res.status(200).json({
    success: true,
    data: {
      exactMatches: filteredExact,
      compatibleMatches: filteredCompatible,
      preliminaryCompatibleGroups: bloodGroup
        ? getCompatibleBloodGroups(bloodGroup, componentType || 'Packed Red Blood Cells')
        : [],
      disclaimer: COMPATIBILITY_DISCLAIMER,
    },
  });
});

export const createInventory = asyncHandler(async (req, res) => {
  const item = await addInventoryStock({ data: req.body, user: req.user });
  res.status(201).json({
    success: true,
    message: 'Blood inventory batch added successfully.',
    data: { inventory: item },
  });
});

export const updateInventory = asyncHandler(async (req, res) => {
  const item = await updateInventoryStock({
    inventoryId: req.params.id,
    updates: req.body,
    user: req.user,
  });

  res.status(200).json({
    success: true,
    message: 'Blood inventory updated successfully.',
    data: { inventory: item },
  });
});

export const deleteInventory = asyncHandler(async (req, res) => {
  const result = await deleteInventoryStock({
    inventoryId: req.params.id,
    user: req.user,
  });

  res.status(200).json({
    success: true,
    message: 'Inventory record removed successfully.',
    data: result,
  });
});

export const listInventoryTransactions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 20, maxLimit: 100 });
  const filter = {};
  if (req.query.bloodBankId) filter.bloodBankId = req.query.bloodBankId;
  if (req.query.transactionType) filter.transactionType = req.query.transactionType;

  if (req.user.role === 'hospital') {
    const hospital = await Hospital.findOne({ userId: req.user._id }).lean();
    if (!hospital || hospital.verificationStatus !== 'verified' || !hospital.linkedBloodBankId) {
      throw new ApiError(403, 'Verified hospital linked to a blood bank is required');
    }
    filter.bloodBankId = hospital.linkedBloodBankId;
  }

  const [transactions, total] = await Promise.all([
    InventoryTransaction.find(filter)
      .populate('bloodBankId', 'name city')
      .populate('performedBy', 'fullName role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    InventoryTransaction.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      transactions,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});
