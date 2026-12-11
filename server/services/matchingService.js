import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { getCompatibleBloodGroups } from '../utils/bloodCompatibility.js';
import { haversineMeters, isValidCoordinates } from '../utils/geo.js';

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const NEAR_RADIUS_METERS = 15000;
const WIDENED_RADIUS_METERS = 30000;
const MAX_NON_URGENT_ALERTS_PER_DAY = 5;

function formatDistanceText(meters) {
  if (!Number.isFinite(meters)) return 'Nearby';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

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

export async function findMatchingDonors({
  bloodGroup,
  componentType = 'Whole Blood',
  city,
  hospitalLocation,
  urgencyLevel = 'Normal',
}) {
  const compatibleGroups = getCompatibleBloodGroups(bloodGroup, componentType);
  if (!compatibleGroups.length) return [];

  const activeUsers = await User.find({ role: 'donor', status: 'active' }).select('_id').lean();
  const activeUserIds = activeUsers.map((u) => u._id);
  if (!activeUserIds.length) return [];

  const ninetyDaysAgo = new Date(Date.now() - NINETY_DAYS_MS);

  const baseQuery = {
    userId: { $in: activeUserIds },
    bloodGroup: { $in: compatibleGroups },
    availabilityStatus: 'available',
    'medicalEligibility.screeningStatus': { $in: ['pending_screening', 'eligible'] },
    'privacySettings.emergencyNotificationOptIn': true,
    $or: [
      { lastDonationDate: null },
      { lastDonationDate: { $exists: false } },
      { lastDonationDate: { $lte: ninetyDaysAgo } },
    ],
  };

  let donors = [];
  const hasHospCoords =
    Array.isArray(hospitalLocation?.coordinates) &&
    hospitalLocation.coordinates.length === 2 &&
    isValidCoordinates(hospitalLocation.coordinates[1], hospitalLocation.coordinates[0]);

  if (hasHospCoords) {
    // Ensure 2dsphere index exists before $near query (important for fresh test DBs)
    try {
      await DonorProfile.init();
    } catch (err) {
      if (err?.code !== 85 && err?.code !== 86) {
        throw err;
      }
    }

    const [hospLng, hospLat] = hospitalLocation.coordinates;
    const runNearQuery = async (maxDistance) =>
      DonorProfile.find({
        ...baseQuery,
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [hospLng, hospLat] },
            $maxDistance: maxDistance,
          },
        },
      })
        .populate('userId', 'fullName city status phone')
        .limit(50)
        .lean();

    donors = await runNearQuery(NEAR_RADIUS_METERS);
    if (donors.length === 0) {
      donors = await runNearQuery(WIDENED_RADIUS_METERS);
    }

    donors = donors.map((d) => {
      const coords = d.location?.coordinates;
      const distanceMeters =
        Array.isArray(coords) && coords.length === 2
          ? Math.round(haversineMeters(coords[1], coords[0], hospLat, hospLng))
          : null;
      return {
        ...d,
        distanceMeters,
        distanceText: formatDistanceText(distanceMeters),
      };
    });
  }

  // Fallback to city matching if geo query was skipped or found 0 donors (e.g. unmapped city or missing GPS)
  if (donors.length === 0) {
    const cityQuery = { ...baseQuery };
    if (city) {
      cityQuery.city = new RegExp(`^${city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    }
    donors = await DonorProfile.find(cityQuery)
      .populate('userId', 'fullName city status phone')
      .limit(50)
      .lean();
  }

  // Rate limit non-urgent alerts: max 5 per donor per day
  const isNonUrgent = String(urgencyLevel || 'Normal').trim().toLowerCase() === 'normal';
  if (isNonUrgent && donors.length > 0) {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const donorUserIds = donors.map((d) => d.userId?._id || d.userId);
    const counts = await Notification.aggregate([
      {
        $match: {
          user_id: { $in: donorUserIds },
          type: 'NEW_REQUEST',
          urgency: 'normal',
          createdAt: { $gte: startOfDay },
        },
      },
      { $group: { _id: '$user_id', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    donors = donors.filter((d) => {
      const uid = String(d.userId?._id || d.userId);
      return (countMap.get(uid) || 0) < MAX_NON_URGENT_ALERTS_PER_DAY;
    });
  }

  return donors;
}
