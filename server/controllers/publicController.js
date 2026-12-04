import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { syncExpiredInventory } from '../services/inventoryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { BLOOD_GROUPS, COMPATIBILITY_DISCLAIMER } from '../utils/bloodCompatibility.js';

export const getPublicStats = asyncHandler(async (req, res) => {
  await syncExpiredInventory();
  const now = new Date();

  const [
    totalDonors,
    verifiedBloodBanks,
    verifiedHospitals,
    fulfilledRequests,
    unitsAgg,
    groupAgg,
  ] = await Promise.all([
    DonorProfile.countDocuments(),
    BloodBank.countDocuments({ isVerified: true, isActive: true }),
    Hospital.countDocuments({ verificationStatus: 'verified' }),
    BloodRequest.countDocuments({ status: 'Fulfilled' }),
    BloodInventory.aggregate([
      {
        $match: {
          verified: true,
          expiryDate: { $gt: now },
          stockStatus: { $in: ['available', 'low_stock'] },
          unitsAvailable: { $gt: 0 },
        },
      },
      { $group: { _id: null, totalUnits: { $sum: '$unitsAvailable' } } },
    ]),
    BloodInventory.aggregate([
      {
        $match: {
          verified: true,
          expiryDate: { $gt: now },
          stockStatus: { $in: ['available', 'low_stock'] },
          unitsAvailable: { $gt: 0 },
        },
      },
      { $group: { _id: '$bloodGroup', units: { $sum: '$unitsAvailable' } } },
    ]),
  ]);

  const groupMap = new Map(groupAgg.map((g) => [g._id, g.units]));
  const bloodGroupStock = BLOOD_GROUPS.map((bg) => ({
    bloodGroup: bg,
    units: groupMap.get(bg) || 0,
  }));

  res.status(200).json({
    success: true,
    data: {
      totalDonors,
      verifiedBloodBanks,
      verifiedHospitals,
      fulfilledRequests,
      availableUnits: unitsAgg[0]?.totalUnits || 0,
      bloodGroupStock,
      disclaimer: COMPATIBILITY_DISCLAIMER,
    },
  });
});

export const submitContactMessage = asyncHandler(async (req, res) => {
  const saved = await ContactMessage.create(req.body);
  res.status(201).json({
    success: true,
    message: 'Thank you for contacting Bloodweb. Our support team will review your message shortly.',
    data: { id: saved._id },
  });
});
