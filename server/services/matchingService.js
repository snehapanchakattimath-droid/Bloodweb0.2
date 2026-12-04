import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { User } from '../models/User.js';
import { getCompatibleBloodGroups } from '../utils/bloodCompatibility.js';

export async function findMatchingVerifiedInventory({
  bloodGroup,
  componentType,
  city,
  minUnits = 1,
  includeCompatible = true,
}) {
  const now = new Date();

  const bankFilter = {
    isVerified: true,
    isActive: true,
  };
  if (city) {
    bankFilter.city = new RegExp(`^${city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
  }

  const verifiedBanks = await BloodBank.find(bankFilter).lean();
  if (!verifiedBanks.length) {
    return { exactMatches: [], compatibleMatches: [] };
  }

  const bankMap = new Map(verifiedBanks.map((b) => [String(b._id), b]));
  const bankIds = verifiedBanks.map((b) => b._id);

  const compatibleGroups =
    includeCompatible && bloodGroup
      ? getCompatibleBloodGroups(bloodGroup, componentType || 'Packed Red Blood Cells')
      : bloodGroup
        ? [bloodGroup]
        : [];

  const invFilter = {
    bloodBankId: { $in: bankIds },
    verified: true,
    expiryDate: { $gt: now },
    unitsAvailable: { $gte: minUnits },
    stockStatus: { $in: ['available', 'low_stock'] },
  };

  if (compatibleGroups.length) {
    invFilter.bloodGroup = { $in: compatibleGroups };
  }
  if (componentType) {
    invFilter.componentType = componentType;
  }

  const items = await BloodInventory.find(invFilter)
    .sort({ expiryDate: 1, unitsAvailable: -1 })
    .lean();

  const exactMatches = [];
  const compatibleMatches = [];

  for (const item of items) {
    const bank = bankMap.get(String(item.bloodBankId));
    if (!bank) continue;

    const enriched = {
      _id: item._id,
      bloodGroup: item.bloodGroup,
      componentType: item.componentType,
      unitsAvailable: item.unitsAvailable,
      collectionDate: item.collectionDate,
      expiryDate: item.expiryDate,
      batchReferenceId: item.batchReferenceId,
      stockStatus: item.stockStatus,
      updatedAt: item.updatedAt,
      isExactMatch: bloodGroup ? item.bloodGroup === bloodGroup : true,
      bloodBank: {
        _id: bank._id,
        name: bank.name,
        city: bank.city,
        address: bank.address,
        phone: bank.phone,
        email: bank.email,
        operatingHours: bank.operatingHours,
        isVerified: bank.isVerified,
      },
    };

    if (enriched.isExactMatch) {
      exactMatches.push(enriched);
    } else {
      compatibleMatches.push(enriched);
    }
  }

  return { exactMatches, compatibleMatches };
}

export async function findMatchingDonors({ bloodGroup, componentType = 'Whole Blood', city }) {
  const compatibleGroups = getCompatibleBloodGroups(bloodGroup, componentType);
  if (!compatibleGroups.length) return [];

  const activeUsers = await User.find({ role: 'donor', status: 'active' }).select('_id').lean();
  const activeUserIds = activeUsers.map((u) => u._id);

  const query = {
    userId: { $in: activeUserIds },
    bloodGroup: { $in: compatibleGroups },
    availabilityStatus: 'available',
    'medicalEligibility.screeningStatus': { $in: ['pending_screening', 'eligible'] },
    'privacySettings.emergencyNotificationOptIn': true,
  };

  if (city) {
    query.city = new RegExp(`^${city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
  }

  const donors = await DonorProfile.find(query)
    .populate('userId', 'fullName city status')
    .limit(50)
    .lean();

  return donors;
}
