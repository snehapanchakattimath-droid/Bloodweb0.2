import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { Donation } from '../models/Donation.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { User } from '../models/User.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';
import { syncExpiredInventory } from './inventoryService.js';

export async function getAdminDashboardStats() {
  await syncExpiredInventory();
  const now = new Date();

  const [
    totalUsers,
    totalDonors,
    totalPatients,
    totalHospitals,
    verifiedHospitals,
    totalBloodBanks,
    verifiedBloodBanks,
    inventoryAgg,
    pendingRequests,
    completedRequests,
    emergencyRequests,
    totalRequests,
    recentRequests,
    bloodGroupBreakdown,
  ] = await Promise.all([
    User.countDocuments(),
    DonorProfile.countDocuments(),
    User.countDocuments({ role: 'patient' }),
    Hospital.countDocuments(),
    Hospital.countDocuments({ verificationStatus: 'verified' }),
    BloodBank.countDocuments(),
    BloodBank.countDocuments({ isVerified: true, isActive: true }),
    BloodInventory.aggregate([
      {
        $match: {
          expiryDate: { $gt: now },
          stockStatus: { $in: ['available', 'low_stock'] },
          unitsAvailable: { $gt: 0 },
        },
      },
      { $group: { _id: null, totalUnits: { $sum: '$unitsAvailable' } } },
    ]),
    BloodRequest.countDocuments({ status: { $in: ['Pending', 'Under Review', 'Approved', 'Processing'] } }),
    BloodRequest.countDocuments({ status: 'Fulfilled' }),
    BloodRequest.countDocuments({ isEmergency: true, status: { $ne: 'Cancelled' } }),
    BloodRequest.countDocuments(),
    BloodRequest.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .select('requestCode patientName bloodGroup componentType requiredUnits city urgencyLevel status createdAt')
      .lean(),
    BloodInventory.aggregate([
      {
        $match: {
          expiryDate: { $gt: now },
          stockStatus: { $in: ['available', 'low_stock'] },
        },
      },
      {
        $group: {
          _id: '$bloodGroup',
          units: { $sum: '$unitsAvailable' },
        },
      },
    ]),
  ]);

  const groupMap = new Map(bloodGroupBreakdown.map((g) => [g._id, g.units]));
  const inventoryByBloodGroup = BLOOD_GROUPS.map((bg) => ({
    bloodGroup: bg,
    units: groupMap.get(bg) || 0,
  }));

  return {
    kpis: {
      totalUsers,
      totalDonors,
      totalPatients,
      totalHospitals,
      verifiedHospitals,
      totalBloodBanks,
      verifiedBloodBanks,
      availableBloodUnits: inventoryAgg[0]?.totalUnits || 0,
      pendingRequests,
      completedRequests,
      emergencyRequests,
      totalRequests,
    },
    inventoryByBloodGroup,
    recentRequests,
  };
}

export async function getAdminReports({ city, bloodGroup } = {}) {
  await syncExpiredInventory();
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  let cityBankIds = null;
  if (city) {
    const banks = await BloodBank.find({
      city: new RegExp(city.trim(), 'i'),
    })
      .select('_id')
      .lean();
    cityBankIds = banks.map((b) => b._id);
  }

  const invMatch = {};
  if (cityBankIds) invMatch.bloodBankId = { $in: cityBankIds };
  if (bloodGroup) invMatch.bloodGroup = bloodGroup;

  const reqMatch = {};
  if (city) reqMatch.city = new RegExp(city.trim(), 'i');
  if (bloodGroup) reqMatch.bloodGroup = bloodGroup;

  const [
    inventoryByGroupAndComponent,
    expiringSoonCount,
    expiredCount,
    monthlyRequests,
    monthlyDonations,
    userRoleStats,
    availableByGroup,
  ] = await Promise.all([
    BloodInventory.aggregate([
      { $match: { ...invMatch, expiryDate: { $gt: now }, unitsAvailable: { $gt: 0 } } },
      {
        $group: {
          _id: { bloodGroup: '$bloodGroup', componentType: '$componentType' },
          totalUnits: { $sum: '$unitsAvailable' },
          batches: { $sum: 1 },
        },
      },
      { $sort: { '_id.bloodGroup': 1 } },
    ]),
    BloodInventory.countDocuments({
      ...invMatch,
      expiryDate: { $gt: now, $lte: sevenDaysFromNow },
      unitsAvailable: { $gt: 0 },
    }),
    BloodInventory.countDocuments({
      ...invMatch,
      $or: [{ expiryDate: { $lte: now } }, { stockStatus: 'expired' }],
    }),
    BloodRequest.aggregate([
      { $match: reqMatch },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          total: { $sum: 1 },
          fulfilled: {
            $sum: { $cond: [{ $eq: ['$status', 'Fulfilled'] }, 1, 0] },
          },
          emergency: {
            $sum: { $cond: ['$isEmergency', 1, 0] },
          },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Donation.aggregate([
      { $match: { status: 'completed' } },
      {
        $group: {
          _id: {
            year: { $year: '$donationDate' },
            month: { $month: '$donationDate' },
          },
          donations: { $sum: 1 },
          units: { $sum: '$unitsDonated' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    User.aggregate([
      {
        $group: {
          _id: '$role',
          total: { $sum: 1 },
          active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
          suspended: { $sum: { $cond: [{ $eq: ['$status', 'suspended'] }, 1, 0] } },
        },
      },
    ]),
    BloodInventory.aggregate([
      {
        $match: {
          ...invMatch,
          expiryDate: { $gt: now },
          stockStatus: { $in: ['available', 'low_stock'] },
        },
      },
      {
        $group: {
          _id: '$bloodGroup',
          units: { $sum: '$unitsAvailable' },
        },
      },
    ]),
  ]);

  const availMap = new Map(availableByGroup.map((item) => [item._id, item.units]));
  const shortageReport = BLOOD_GROUPS.map((bg) => {
    const units = availMap.get(bg) || 0;
    return {
      bloodGroup: bg,
      unitsAvailable: units,
      shortageLevel: units === 0 ? 'Critical Shortage' : units <= 10 ? 'Low Stock' : 'Healthy',
    };
  });

  const formatMonth = (y, m) => `${y}-${String(m).padStart(2, '0')}`;

  return {
    inventoryReport: {
      breakdown: inventoryByGroupAndComponent.map((row) => ({
        bloodGroup: row._id.bloodGroup,
        componentType: row._id.componentType,
        totalUnits: row.totalUnits,
        batches: row.batches,
      })),
      expiringSoonBatches: expiringSoonCount,
      expiredBatches: expiredCount,
    },
    monthlyRequests: monthlyRequests.map((r) => ({
      month: formatMonth(r._id.year, r._id.month),
      total: r.total,
      fulfilled: r.fulfilled,
      emergency: r.emergency,
    })),
    monthlyDonations: monthlyDonations.map((d) => ({
      month: formatMonth(d._id.year, d._id.month),
      donations: d.donations,
      units: d.units,
    })),
    userStatistics: userRoleStats.map((u) => ({
      role: u._id,
      total: u.total,
      active: u.active,
      suspended: u.suspended,
    })),
    shortageReport,
  };
}
