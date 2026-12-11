import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { syncExpiredInventory } from '../services/inventoryService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export const listBloodBanks = asyncHandler(async (req, res) => {
  await syncExpiredInventory();
  const { page, limit, skip } = parsePagination(req.query, { page: 1, limit: 20, maxLimit: 100 });
  const filter = {};

  if (req.user?.role !== 'admin') {
    filter.isVerified = true;
    filter.isActive = true;
  } else {
    if (req.query.isVerified !== undefined) {
      filter.isVerified = req.query.isVerified === 'true';
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }
  }

  if (req.query.city) {
    filter.city = new RegExp(req.query.city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (req.query.search) {
    const rx = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { city: rx }, { address: rx }];
  }

  const [banks, total] = await Promise.all([
    BloodBank.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    BloodBank.countDocuments(filter),
  ]);

  const now = new Date();
  const bankIds = banks.map((b) => b._id);
  const stockSummary = await BloodInventory.aggregate([
    {
      $match: {
        bloodBankId: { $in: bankIds },
        verified: true,
        expiryDate: { $gt: now },
        unitsAvailable: { $gt: 0 },
        stockStatus: { $in: ['available', 'low_stock'] },
      },
    },
    {
      $group: {
        _id: { bloodBankId: '$bloodBankId', bloodGroup: '$bloodGroup' },
        units: { $sum: '$unitsAvailable' },
      },
    },
  ]);

  const summaryMap = new Map();
  for (const row of stockSummary) {
    const key = String(row._id.bloodBankId);
    if (!summaryMap.has(key)) summaryMap.set(key, { totalUnits: 0, byGroup: {} });
    const entry = summaryMap.get(key);
    entry.totalUnits += row.units;
    entry.byGroup[row._id.bloodGroup] = row.units;
  }

  const enriched = banks.map((bank) => {
    const inv = summaryMap.get(String(bank._id)) || { totalUnits: 0, byGroup: {} };
    return {
      ...bank,
      availableUnits: inv.totalUnits,
      stockByGroup: inv.byGroup,
    };
  });

  res.status(200).json({
    success: true,
    data: {
      bloodBanks: enriched,
      pagination: buildPaginationMeta(total, page, limit),
    },
  });
});

export const getBloodBankById = asyncHandler(async (req, res) => {
  await syncExpiredInventory();
  const bank = await BloodBank.findById(req.params.id).lean();
  if (!bank) throw new ApiError(404, 'Blood bank not found');

  if (req.user?.role !== 'admin' && (!bank.isVerified || !bank.isActive)) {
    throw new ApiError(404, 'Verified blood bank not found');
  }

  const inventory = await BloodInventory.find({
    bloodBankId: bank._id,
    verified: true,
    expiryDate: { $gt: new Date() },
    unitsAvailable: { $gt: 0 },
    stockStatus: { $in: ['available', 'low_stock'] },
  })
    .sort({ bloodGroup: 1, componentType: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: { bloodBank: bank, inventory },
  });
});

export const createBloodBank = asyncHandler(async (req, res) => {
  const bank = await BloodBank.create(req.body);
  res.status(201).json({
    success: true,
    message: 'Blood bank created successfully.',
    data: { bloodBank: bank },
  });
});

export const updateBloodBank = asyncHandler(async (req, res) => {
  const allowedFields = [
    'name',
    'code',
    'city',
    'state',
    'address',
    'phone',
    'email',
    'operatingHours',
    'isActive',
    'isVerified',
    'hospitalId',
  ];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = field === 'hospitalId' && req.body[field] === '' ? null : req.body[field];
    }
  }

  const bank = await BloodBank.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!bank) throw new ApiError(404, 'Blood bank not found');

  res.status(200).json({
    success: true,
    message: 'Blood bank updated successfully.',
    data: { bloodBank: bank },
  });
});
