import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from '../config/db.js';
import { BloodBank } from '../models/BloodBank.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { Donation } from '../models/Donation.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { Notification } from '../models/Notification.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { User } from '../models/User.js';

const SALT_ROUNDS = 12;

export async function seedDemoDatabase({ clearExisting = false } = {}) {
  if (clearExisting) {
    await Promise.all([
      User.deleteMany({}),
      DonorProfile.deleteMany({}),
      PatientProfile.deleteMany({}),
      Hospital.deleteMany({}),
      BloodBank.deleteMany({}),
      BloodInventory.deleteMany({}),
      BloodRequest.deleteMany({}),
      Donation.deleteMany({}),
      Notification.deleteMany({}),
      InventoryTransaction.deleteMany({}),
    ]);
  }

  const existingAdmin = await User.findOne({ email: 'admin@bloodweb.demo' });
  if (existingAdmin && !clearExisting) {
    console.log('Demo seed data already exists. Pass --reset to re-seed.');
    return;
  }

  const demoPasswordHash = await bcrypt.hash('Bloodweb@2026', SALT_ROUNDS);

  // 1. Create Demo Users (Admin, Hospital, Patient, Donors)
  const adminUser = await User.create({
    fullName: 'System Administrator (Demo)',
    email: 'admin@bloodweb.demo',
    passwordHash: demoPasswordHash,
    role: 'admin',
    phone: '+1-555-0100',
    city: 'Austin',
    status: 'active',
    isVerified: true,
  });

  const hospitalUser = await User.create({
    fullName: 'Dr. Elena Rostova (Demo)',
    email: 'hospital@bloodweb.demo',
    passwordHash: demoPasswordHash,
    role: 'hospital',
    phone: '+1-555-0110',
    city: 'Austin',
    status: 'active',
    isVerified: true,
  });

  const pendingHospitalUser = await User.create({
    fullName: 'Northside Medical Center Admin (Demo)',
    email: 'pending.hospital@bloodweb.demo',
    passwordHash: demoPasswordHash,
    role: 'hospital',
    phone: '+1-555-0115',
    city: 'Dallas',
    status: 'active',
    isVerified: false,
  });

  const patientUser = await User.create({
    fullName: 'Alex Rivera (Demo Patient)',
    email: 'patient@bloodweb.demo',
    passwordHash: demoPasswordHash,
    role: 'patient',
    phone: '+1-555-0120',
    city: 'Austin',
    status: 'active',
    isVerified: true,
  });

  await PatientProfile.create({
    userId: patientUser._id,
    bloodGroup: 'A+',
    gender: 'male',
    city: 'Austin',
    address: '420 Oak Ridge Blvd, Austin',
    emergencyContactName: 'Maria Rivera',
    emergencyContactPhone: '+1-555-0121',
  });

  const donorSpecs = [
    {
      fullName: 'Jordan Mercer (Demo Donor)',
      email: 'donor@bloodweb.demo',
      phone: '+1-555-0130',
      city: 'Austin',
      coordinates: [-97.7431, 30.285],
      bloodGroup: 'O-',
      gender: 'male',
      age: 29,
      screeningStatus: 'eligible',
      consentToShareContact: true,
      totalDonations: 4,
    },
    {
      fullName: 'Priya Nair (Demo Donor)',
      email: 'donor2@bloodweb.demo',
      phone: '+1-555-0131',
      city: 'Austin',
      coordinates: [-97.73, 30.275],
      bloodGroup: 'A+',
      gender: 'female',
      age: 26,
      screeningStatus: 'eligible',
      consentToShareContact: false,
      totalDonations: 2,
    },
    {
      fullName: 'Marcus Chen (Demo Donor)',
      email: 'donor3@bloodweb.demo',
      phone: '+1-555-0132',
      city: 'Dallas',
      coordinates: [-96.797, 32.7767],
      bloodGroup: 'B+',
      gender: 'male',
      age: 34,
      screeningStatus: 'pending_screening',
      consentToShareContact: false,
      totalDonations: 1,
    },
    {
      fullName: 'Sofia Patel (Demo Donor)',
      email: 'donor4@bloodweb.demo',
      phone: '+1-555-0133',
      city: 'Houston',
      coordinates: [-95.3698, 29.7604],
      bloodGroup: 'AB-',
      gender: 'female',
      age: 31,
      screeningStatus: 'eligible',
      consentToShareContact: true,
      totalDonations: 3,
    },
  ];

  const donorProfiles = [];
  for (const spec of donorSpecs) {
    const u = await User.create({
      fullName: spec.fullName,
      email: spec.email,
      passwordHash: demoPasswordHash,
      role: 'donor',
      phone: spec.phone,
      city: spec.city,
      status: 'active',
      isVerified: true,
    });

    const profile = await DonorProfile.create({
      userId: u._id,
      age: spec.age,
      gender: spec.gender,
      bloodGroup: spec.bloodGroup,
      city: spec.city,
      location: {
        type: 'Point',
        coordinates: spec.coordinates,
      },
      address: `${spec.city} Demo District`,
      availabilityStatus: 'available',
      medicalEligibility: {
        screeningStatus: spec.screeningStatus,
        screenedBy: spec.screeningStatus === 'eligible' ? adminUser._id : undefined,
        lastScreenedAt: spec.screeningStatus === 'eligible' ? new Date() : undefined,
        disclaimerAccepted: true,
      },
      privacySettings: {
        consentToShareContact: spec.consentToShareContact,
        emergencyNotificationOptIn: true,
      },
      totalDonations: spec.totalDonations,
      lastDonationDate: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
    });
    donorProfiles.push({ user: u, profile });
  }

  // 2. Create Demo Blood Banks & Hospitals
  const bloodBankAustin = await BloodBank.create({
    name: 'Demo Central Austin Blood Bank',
    licenseNumber: 'DEMO-BB-AUS-101',
    email: 'austin.bank@bloodweb.demo',
    phone: '+1-555-0201',
    city: 'Austin',
    address: '100 Medical Parkway, Austin, TX',
    operatingHours: '24/7 Emergency Operations',
    isVerified: true,
    isActive: true,
  });

  const bloodBankDallas = await BloodBank.create({
    name: 'Demo Dallas Regional Blood Center',
    licenseNumber: 'DEMO-BB-DAL-202',
    email: 'dallas.bank@bloodweb.demo',
    phone: '+1-555-0202',
    city: 'Dallas',
    address: '550 Care Plaza, Dallas, TX',
    operatingHours: '24/7 Emergency Operations',
    isVerified: true,
    isActive: true,
  });

  const bloodBankHouston = await BloodBank.create({
    name: 'Demo Houston Community Blood Vault',
    licenseNumber: 'DEMO-BB-HOU-303',
    email: 'houston.bank@bloodweb.demo',
    phone: '+1-555-0203',
    city: 'Houston',
    address: '890 Harbor Health Ave, Houston, TX',
    operatingHours: '06:00 AM - 11:00 PM',
    isVerified: true,
    isActive: true,
  });

  const verifiedHospital = await Hospital.create({
    userId: hospitalUser._id,
    hospitalName: 'Demo St. Jude Regional Hospital',
    registrationNumber: 'DEMO-HOSP-2026-01',
    email: 'hospital@bloodweb.demo',
    phone: '+1-555-0110',
    city: 'Austin',
    address: '210 Hospital Way, Austin, TX',
    hospitalType: 'trust',
    verificationStatus: 'verified',
    verifiedBy: adminUser._id,
    verifiedAt: new Date(),
    linkedBloodBankId: bloodBankAustin._id,
    location: {
      type: 'Point',
      coordinates: [-97.7431, 30.2672],
    },
    authorizedStaff: [
      {
        fullName: 'Dr. Elena Rostova',
        roleTitle: 'Chief Transfusion Officer',
        email: 'erostova@bloodweb.demo',
        phone: '+1-555-0111',
        licenseId: 'MD-TX-8821',
        isActive: true,
      },
      {
        fullName: 'Liam Brooks',
        roleTitle: 'Blood Bank Coordinator',
        email: 'lbrooks@bloodweb.demo',
        phone: '+1-555-0112',
        licenseId: 'BB-TX-4410',
        isActive: true,
      },
    ],
  });

  bloodBankAustin.hospitalId = verifiedHospital._id;
  await bloodBankAustin.save();

  await Hospital.create({
    userId: pendingHospitalUser._id,
    hospitalName: 'Demo Northside Medical Clinic',
    registrationNumber: 'DEMO-HOSP-2026-02',
    email: 'pending.hospital@bloodweb.demo',
    phone: '+1-555-0115',
    city: 'Dallas',
    address: '77 Northside Rd, Dallas, TX',
    hospitalType: 'private',
    verificationStatus: 'pending',
  });

  // 3. Create Demo Inventory Batches (including valid & 1 expired batch for testing expiry handling)
  const now = Date.now();
  const days = (d) => new Date(now + d * 24 * 60 * 60 * 1000);

  const inventoryBatches = [
    {
      bloodBankId: bloodBankAustin._id,
      bloodGroup: 'O-',
      componentType: 'Packed Red Blood Cells',
      unitsAvailable: 14,
      collectionDate: days(-5),
      expiryDate: days(30),
      batchReferenceId: 'DEMO-BATCH-AUS-O-01',
    },
    {
      bloodBankId: bloodBankAustin._id,
      bloodGroup: 'A+',
      componentType: 'Packed Red Blood Cells',
      unitsAvailable: 22,
      collectionDate: days(-4),
      expiryDate: days(32),
      batchReferenceId: 'DEMO-BATCH-AUS-AP-02',
    },
    {
      bloodBankId: bloodBankAustin._id,
      bloodGroup: 'B+',
      componentType: 'Platelets',
      unitsAvailable: 4,
      collectionDate: days(-1),
      expiryDate: days(4),
      batchReferenceId: 'DEMO-BATCH-AUS-BP-03',
    },
    {
      bloodBankId: bloodBankAustin._id,
      bloodGroup: 'AB+',
      componentType: 'Plasma',
      unitsAvailable: 18,
      collectionDate: days(-10),
      expiryDate: days(180),
      batchReferenceId: 'DEMO-BATCH-AUS-ABP-04',
    },
    {
      bloodBankId: bloodBankDallas._id,
      bloodGroup: 'O+',
      componentType: 'Whole Blood',
      unitsAvailable: 16,
      collectionDate: days(-6),
      expiryDate: days(28),
      batchReferenceId: 'DEMO-BATCH-DAL-OP-05',
    },
    {
      bloodBankId: bloodBankDallas._id,
      bloodGroup: 'A-',
      componentType: 'Packed Red Blood Cells',
      unitsAvailable: 9,
      collectionDate: days(-3),
      expiryDate: days(34),
      batchReferenceId: 'DEMO-BATCH-DAL-AM-06',
    },
    {
      bloodBankId: bloodBankHouston._id,
      bloodGroup: 'B-',
      componentType: 'Plasma',
      unitsAvailable: 12,
      collectionDate: days(-12),
      expiryDate: days(150),
      batchReferenceId: 'DEMO-BATCH-HOU-BM-07',
    },
    {
      bloodBankId: bloodBankHouston._id,
      bloodGroup: 'AB-',
      componentType: 'Packed Red Blood Cells',
      unitsAvailable: 5,
      collectionDate: days(-2),
      expiryDate: days(35),
      batchReferenceId: 'DEMO-BATCH-HOU-ABM-08',
    },
    // Expired batch (never shown in Smart Blood Finder)
    {
      bloodBankId: bloodBankAustin._id,
      bloodGroup: 'O+',
      componentType: 'Platelets',
      unitsAvailable: 3,
      collectionDate: days(-10),
      expiryDate: days(-2),
      batchReferenceId: 'DEMO-BATCH-EXPIRED-09',
    },
  ];

  for (const batch of inventoryBatches) {
    const created = await BloodInventory.create({
      ...batch,
      verified: true,
      lastUpdatedBy: adminUser._id,
    });

    await InventoryTransaction.create({
      inventoryId: created._id,
      bloodBankId: created.bloodBankId,
      bloodGroup: created.bloodGroup,
      componentType: created.componentType,
      transactionType: 'stock_in',
      unitsChanged: created.unitsAvailable,
      previousUnits: 0,
      newUnits: created.unitsAvailable,
      performedBy: adminUser._id,
      reason: 'Demo seed initial inventory',
    });
  }

  // 4. Create Demo Donations
  await Donation.create([
    {
      donorProfileId: donorProfiles[0].profile._id,
      donorUserId: donorProfiles[0].user._id,
      bloodBankId: bloodBankAustin._id,
      bloodGroup: 'O-',
      componentType: 'Whole Blood',
      unitsDonated: 1,
      donationDate: days(-100),
      status: 'completed',
      notes: 'Demo routine whole blood donation',
      recordedBy: adminUser._id,
    },
    {
      donorProfileId: donorProfiles[1].profile._id,
      donorUserId: donorProfiles[1].user._id,
      bloodBankId: bloodBankAustin._id,
      bloodGroup: 'A+',
      componentType: 'Packed Red Blood Cells',
      unitsDonated: 1,
      donationDate: days(-120),
      status: 'completed',
      notes: 'Demo donation recorded',
      recordedBy: adminUser._id,
    },
  ]);

  // 5. Create Demo Blood Requests
  const emergencyReq = await BloodRequest.create({
    requestCode: 'REQ-DEMO-1001',
    requesterUserId: patientUser._id,
    requesterRole: 'patient',
    assignedBloodBankId: bloodBankAustin._id,
    patientName: 'Alex Rivera',
    bloodGroup: 'A+',
    componentType: 'Packed Red Blood Cells',
    requiredUnits: 2,
    hospitalName: 'Demo St. Jude Regional Hospital',
    city: 'Austin',
    hospitalLocation: {
      type: 'Point',
      coordinates: [-97.7431, 30.2672],
    },
    requiredDate: days(1),
    urgencyLevel: 'Critical',
    isEmergency: true,
    contactPhone: '+1-555-0120',
    contactEmail: 'patient@bloodweb.demo',
    additionalNotes: 'Scheduled urgent surgery preparation (Demo)',
    status: 'Pending',
    matchedBloodBankIds: [bloodBankAustin._id],
    donorResponses: [
      {
        donorProfileId: donorProfiles[0].profile._id,
        donorUserId: donorProfiles[0].user._id,
        status: 'notified',
        shareContactWithRequester: false,
      },
      {
        donorProfileId: donorProfiles[1].profile._id,
        donorUserId: donorProfiles[1].user._id,
        status: 'notified',
        shareContactWithRequester: false,
      },
    ],
    statusHistory: [
      {
        status: 'Pending',
        changedBy: patientUser._id,
        note: 'Demo emergency request submitted',
      },
    ],
  });

  await BloodRequest.create({
    requestCode: 'REQ-DEMO-1002',
    requesterUserId: hospitalUser._id,
    requesterRole: 'hospital',
    hospitalId: verifiedHospital._id,
    assignedBloodBankId: bloodBankAustin._id,
    patientName: 'Ward 4 Trauma Unit (Demo)',
    bloodGroup: 'O-',
    componentType: 'Packed Red Blood Cells',
    requiredUnits: 3,
    fulfilledUnits: 3,
    hospitalName: 'Demo St. Jude Regional Hospital',
    city: 'Austin',
    requiredDate: days(-3),
    urgencyLevel: 'Urgent',
    isEmergency: true,
    contactPhone: '+1-555-0110',
    status: 'Fulfilled',
    reviewedBy: adminUser._id,
    reviewedAt: days(-3),
    matchedBloodBankIds: [bloodBankAustin._id],
    statusHistory: [
      { status: 'Pending', changedBy: hospitalUser._id, note: 'Request created' },
      { status: 'Fulfilled', changedBy: adminUser._id, note: 'Issued from verified Austin bank' },
    ],
  });

  // 6. Create Demo Notifications
  await Notification.create([
    {
      recipientUserId: donorProfiles[0].user._id,
      type: 'matching_request',
      title: 'URGENT: A+ Packed Red Blood Cells Needed in Austin',
      message: `Request ${emergencyReq.requestCode} at Demo St. Jude Regional Hospital needs 2 units.`,
      relatedModel: 'BloodRequest',
      relatedId: emergencyReq._id,
      priority: 'critical',
    },
    {
      recipientUserId: adminUser._id,
      type: 'account_verification',
      title: 'Hospital Verification Pending',
      message: 'Demo Northside Medical Clinic (Dallas) awaits verification review.',
      relatedModel: 'Hospital',
      priority: 'high',
    },
  ]);

  console.log('Bloodweb demo seed data inserted successfully.');
}

// Run when executed directly via `node seeds/seedDemoData.js`
if (process.argv[1] && process.argv[1].endsWith('seedDemoData.js')) {
  const reset = process.argv.includes('--reset');
  connectDB()
    .then(() => seedDemoDatabase({ clearExisting: reset }))
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}
