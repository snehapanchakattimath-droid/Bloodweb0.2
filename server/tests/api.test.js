import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { BloodInventory } from '../models/BloodInventory.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { User } from '../models/User.js';
import { seedDemoDatabase } from '../seeds/seedDemoData.js';

let mongod;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
});

afterAll(async () => {
  await disconnectDB();
  if (mongod) {
    await mongod.stop();
  }
});

describe('Bloodweb Full-Stack API Integration Tests', () => {
  let adminToken;
  let donorToken;
  let patientToken;
  let hospitalToken;
  let hospitalId;
  let bloodBankId;
  let validInventoryId;
  let requestId;

  it('registers donor, patient, and hospital users while preventing duplicate emails and plain-text passwords', async () => {
    // Donor registration
    const donorRes = await request(app).post('/api/auth/register').send({
      fullName: 'Test Donor One',
      email: 'donor.test@bloodweb.org',
      password: 'Password123',
      role: 'donor',
      phone: '+1555000111',
      city: 'Austin',
      bloodGroup: 'O-',
      gender: 'male',
      age: 28,
      consentToShareContact: false,
      disclaimerAccepted: true,
    });
    expect(donorRes.status).toBe(201);
    expect(donorRes.body.data.token).toBeTruthy();
    expect(donorRes.body.data.user.passwordHash).toBeUndefined();
    donorToken = donorRes.body.data.token;

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate Donor',
      email: 'donor.test@bloodweb.org',
      password: 'Password123',
      role: 'donor',
      phone: '+1555000112',
      city: 'Austin',
      bloodGroup: 'O+',
      gender: 'female',
      age: 25,
    });
    expect(dupRes.status).toBe(409);

    // Patient registration
    const patientRes = await request(app).post('/api/auth/register').send({
      fullName: 'Test Patient One',
      email: 'patient.test@bloodweb.org',
      password: 'Password123',
      role: 'patient',
      phone: '+1555000222',
      city: 'Austin',
      bloodGroup: 'A+',
    });
    expect(patientRes.status).toBe(201);
    patientToken = patientRes.body.data.token;

    // Hospital registration (starts unverified)
    const hospRes = await request(app).post('/api/auth/register').send({
      fullName: 'Dr. Hospital Admin',
      email: 'hospital.test@bloodweb.org',
      password: 'Password123',
      role: 'hospital',
      phone: '+1555000333',
      city: 'Austin',
      hospitalName: 'Test Mercy Hospital',
      registrationNumber: 'TEST-REG-991',
      address: '100 Clinic Way, Austin',
      hospitalType: 'private',
    });
    expect(hospRes.status).toBe(201);
    expect(hospRes.body.data.user.isVerified).toBe(false);
    hospitalToken = hospRes.body.data.token;

    // Create Admin user in DB and login
    const passwordHash = await bcrypt.hash('AdminPass123', 10);
    await User.create({
      fullName: 'Test Admin',
      email: 'admin.test@bloodweb.org',
      passwordHash,
      role: 'admin',
      phone: '+1555000999',
      city: 'Austin',
      status: 'active',
      isVerified: true,
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin.test@bloodweb.org',
      password: 'AdminPass123',
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.headers['set-cookie']).toBeDefined();
    adminToken = adminLogin.body.data.token;
  });

  it('supports forgot-password and reset-password workflow', async () => {
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'patient.test@bloodweb.org' });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.resetToken;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      password: 'NewPassword123',
    });
    expect(resetRes.status).toBe(200);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'patient.test@bloodweb.org',
      password: 'NewPassword123',
    });
    expect(loginRes.status).toBe(200);
    patientToken = loginRes.body.data.token;
  });

  it('enforces role-based authorization and hospital verification gate', async () => {
    // Donor cannot access admin dashboard
    const forbiddenAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${donorToken}`);
    expect(forbiddenAdmin.status).toBe(403);

    // Unverified hospital cannot submit institutional request
    const unverifiedReq = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${hospitalToken}`)
      .send({
        patientName: 'Ward 2 Patient',
        bloodGroup: 'A+',
        componentType: 'Packed Red Blood Cells',
        requiredUnits: 2,
        hospitalName: 'Test Mercy Hospital',
        city: 'Austin',
        requiredDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'Urgent',
        contactPhone: '+1555000333',
      });
    expect(unverifiedReq.status).toBe(403);

    // Admin lists and verifies hospital
    const hospitalsList = await request(app)
      .get('/api/admin/hospitals')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(hospitalsList.status).toBe(200);
    hospitalId = hospitalsList.body.data.hospitals[0]._id;

    const verifyRes = await request(app)
      .patch(`/api/admin/hospitals/${hospitalId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'verified', verificationNotes: 'License confirmed' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.hospital.verificationStatus).toBe('verified');
  });

  it('manages blood banks, inventory creation, expiry exclusion, and unauthorized inventory protection', async () => {
    const bankRes = await request(app)
      .post('/api/blood-banks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Test Central Blood Bank',
        licenseNumber: 'TEST-BB-101',
        email: 'bank@bloodweb.org',
        phone: '+1555000444',
        city: 'Austin',
        address: '200 Bank St, Austin',
        isVerified: true,
        isActive: true,
      });
    expect(bankRes.status).toBe(201);
    bloodBankId = bankRes.body.data.bloodBank._id;

    // Patient cannot create inventory
    const forbiddenInv = await request(app)
      .post('/api/inventory')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        bloodBankId,
        bloodGroup: 'O-',
        componentType: 'Packed Red Blood Cells',
        unitsAvailable: 10,
        collectionDate: new Date(Date.now() - 86400000).toISOString(),
        expiryDate: new Date(Date.now() + 20 * 86400000).toISOString(),
        batchReferenceId: 'UNAUTHORIZED-BATCH',
      });
    expect(forbiddenInv.status).toBe(403);

    // Admin adds valid O- PRBC batch
    const validInv = await request(app)
      .post('/api/inventory')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        bloodBankId,
        bloodGroup: 'O-',
        componentType: 'Packed Red Blood Cells',
        unitsAvailable: 8,
        collectionDate: new Date(Date.now() - 86400000).toISOString(),
        expiryDate: new Date(Date.now() + 25 * 86400000).toISOString(),
        batchReferenceId: 'TEST-BATCH-VALID-1',
      });
    expect(validInv.status).toBe(201);
    validInventoryId = validInv.body.data.inventory._id;

    // Admin inserts an already-expired batch directly to verify Smart Blood Finder excludes it
    await BloodInventory.create({
      bloodBankId,
      bloodGroup: 'A+',
      componentType: 'Platelets',
      unitsAvailable: 5,
      collectionDate: new Date(Date.now() - 10 * 86400000),
      expiryDate: new Date(Date.now() - 86400000),
      batchReferenceId: 'TEST-BATCH-EXPIRED-1',
      verified: true,
    });

    // Smart Blood Finder returns valid O- match for A+ PRBC (compatible) and excludes expired A+ Platelets
    const searchRes = await request(app).get(
      '/api/inventory/search?bloodGroup=A%2B&componentType=Packed+Red+Blood+Cells&city=Austin'
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.compatibleMatches.length).toBe(1);
    expect(searchRes.body.data.disclaimer).toContain('Preliminary search assistance');

    const expiredSearch = await request(app).get(
      '/api/inventory/search?bloodGroup=A%2B&componentType=Platelets&city=Austin'
    );
    expect(expiredSearch.status).toBe(200);
    expect(expiredSearch.body.data.exactMatches.length).toBe(0);
  });

  it('handles emergency request creation, duplicate prevention, donor privacy, matching, and fulfillment inventory deduction', async () => {
    const reqPayload = {
      patientName: 'Emergency Patient A',
      bloodGroup: 'O-',
      componentType: 'Packed Red Blood Cells',
      requiredUnits: 2,
      hospitalName: 'Test Mercy Hospital',
      city: 'Austin',
      requiredDate: new Date(Date.now() + 86400000).toISOString(),
      urgencyLevel: 'Critical',
      isEmergency: true,
      contactPhone: '+1555000222',
    };

    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send(reqPayload);
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.matchedInventoryCount).toBeGreaterThanOrEqual(1);
    expect(createRes.body.data.notifiedDonorsCount).toBeGreaterThanOrEqual(1);
    requestId = createRes.body.data.bloodRequest._id;

    // Duplicate active request prevented
    const dupReq = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send(reqPayload);
    expect(dupReq.status).toBe(409);

    // Donor privacy check before consent
    const detailBefore = await request(app)
      .get(`/api/requests/${requestId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(detailBefore.status).toBe(200);
    expect(detailBefore.body.data.request.donorResponses[0].donorPhone).toBeUndefined();
    expect(detailBefore.body.data.request.donorResponses[0].contactProtected).toBe(true);

    // Donor receives notification & accepts request without sharing contact
    const donorNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${donorToken}`);
    expect(donorNotifs.status).toBe(200);
    expect(donorNotifs.body.data.unreadCount).toBeGreaterThanOrEqual(1);

    const respondRes = await request(app)
      .post(`/api/donors/requests/${requestId}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ response: 'accepted', shareContactWithRequester: false });
    expect(respondRes.status).toBe(200);

    // Admin approves and fulfills request, deducting 2 units from inventory
    const approveRes = await request(app)
      .patch(`/api/requests/${requestId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Approved' });
    expect(approveRes.status).toBe(200);

    const fulfillRes = await request(app)
      .patch(`/api/requests/${requestId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Fulfilled' });
    expect(fulfillRes.status).toBe(200);
    expect(fulfillRes.body.data.request.fulfilledUnits).toBe(2);

    const updatedInv = await BloodInventory.findById(validInventoryId);
    expect(updatedInv.unitsAvailable).toBe(6);

    const issueTx = await InventoryTransaction.findOne({
      inventoryId: validInventoryId,
      transactionType: 'issue',
    });
    expect(issueTx).toBeTruthy();
    expect(issueTx.unitsChanged).toBe(-2);
  });

  it('serves admin dashboard stats, reports, public contact submission, and demo seeding', async () => {
    const contactRes = await request(app).post('/api/public/contact').send({
      fullName: 'Visitor One',
      email: 'visitor@example.com',
      subject: 'Blood Drive Inquiry',
      message: 'We would like to partner for a community blood drive.',
    });
    expect(contactRes.status).toBe(201);

    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.availableBloodUnits).toBe(6);
    expect(dashRes.body.data.kpis.completedRequests).toBe(1);

    const reportsRes = await request(app)
      .get('/api/admin/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reportsRes.status).toBe(200);
    expect(reportsRes.body.data.shortageReport.length).toBe(8);

    // Test demo seeder cleanly
    await seedDemoDatabase({ clearExisting: true });
    const statsRes = await request(app).get('/api/public/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalDonors).toBe(4);
    expect(statsRes.body.data.verifiedBloodBanks).toBe(3);
  });

  it('supports donor profile/availability, hospital staff management, request cancellation, inventory update/deletion, user suspension, and logout', async () => {
    // Login with seeded accounts
    const [donorLogin, patientLogin, hospitalLogin, adminLogin] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'donor@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'patient@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'hospital@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'admin@bloodweb.demo', password: 'Bloodweb@2026' }),
    ]);

    const dTok = donorLogin.body.data.token;
    const pTok = patientLogin.body.data.token;
    const hTok = hospitalLogin.body.data.token;
    const aTok = adminLogin.body.data.token;

    // Donor profile + availability + history
    const donorProfileRes = await request(app)
      .put('/api/donors/profile')
      .set('Authorization', `Bearer ${dTok}`)
      .send({ city: 'Austin', address: 'Updated Private Street' });
    expect(donorProfileRes.status).toBe(200);

    const availRes = await request(app)
      .patch('/api/donors/availability')
      .set('Authorization', `Bearer ${dTok}`)
      .send({ availabilityStatus: 'unavailable' });
    expect(availRes.status).toBe(200);
    expect(availRes.body.data.donor.availabilityStatus).toBe('unavailable');

    const histRes = await request(app)
      .get('/api/donors/history')
      .set('Authorization', `Bearer ${dTok}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.donations.length).toBeGreaterThanOrEqual(1);

    // Hospital staff management + verified institutional request + patient cancel
    const addStaffRes = await request(app)
      .post('/api/hospitals/staff')
      .set('Authorization', `Bearer ${hTok}`)
      .send({
        fullName: 'Nurse Priya',
        roleTitle: 'Hematology Nurse',
        email: 'nurse.priya@bloodweb.demo',
        licenseId: 'RN-909',
      });
    expect(addStaffRes.status).toBe(201);
    const staffId = addStaffRes.body.data.authorizedStaff.at(-1)._id;

    const toggleStaffRes = await request(app)
      .patch(`/api/hospitals/staff/${staffId}`)
      .set('Authorization', `Bearer ${hTok}`);
    expect(toggleStaffRes.status).toBe(200);

    const hospReqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${hTok}`)
      .send({
        patientName: 'ICU Bed 9',
        bloodGroup: 'A+',
        componentType: 'Packed Red Blood Cells',
        requiredUnits: 1,
        hospitalName: 'Demo St. Jude Regional Hospital',
        city: 'Austin',
        requiredDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'Normal',
        contactPhone: '+15550110',
      });
    expect(hospReqRes.status).toBe(201);

    // Patient creates and cancels a pending request
    const patReqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${pTok}`)
      .send({
        patientName: 'Cancelable Patient',
        bloodGroup: 'B+',
        componentType: 'Plasma',
        requiredUnits: 1,
        hospitalName: 'Demo St. Jude Regional Hospital',
        city: 'Austin',
        requiredDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'Normal',
        contactPhone: '+15550120',
      });
    expect(patReqRes.status).toBe(201);

    const cancelRes = await request(app)
      .patch(`/api/requests/${patReqRes.body.data.bloodRequest._id}/cancel`)
      .set('Authorization', `Bearer ${pTok}`)
      .send({ note: 'No longer needed' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.request.status).toBe('Cancelled');

    // Admin updates and removes expired inventory
    const invListRes = await request(app)
      .get('/api/inventory?stockStatus=expired')
      .set('Authorization', `Bearer ${aTok}`);
    expect(invListRes.status).toBe(200);
    expect(invListRes.body.data.inventory.length).toBeGreaterThanOrEqual(1);

    const expiredId = invListRes.body.data.inventory[0]._id;
    const delExpiredRes = await request(app)
      .delete(`/api/inventory/${expiredId}`)
      .set('Authorization', `Bearer ${aTok}`);
    expect(delExpiredRes.status).toBe(200);

    // Admin suspends patient user and verifies access is blocked
    const usersRes = await request(app)
      .get('/api/admin/users?search=patient@bloodweb.demo')
      .set('Authorization', `Bearer ${aTok}`);
    const patUserId = usersRes.body.data.users[0]._id;

    const suspendRes = await request(app)
      .patch(`/api/admin/users/${patUserId}/status`)
      .set('Authorization', `Bearer ${aTok}`)
      .send({ status: 'suspended' });
    expect(suspendRes.status).toBe(200);

    const blockedMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${pTok}`);
    expect(blockedMe.status).toBe(403);

    // Logout clears cookie
    const logoutRes = await request(app).post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
  });

  it('handles FormData string booleans and dispatches SMS logs to patient and donors', async () => {
    const patReg = await request(app).post('/api/auth/register').send({
      fullName: 'SMS Test Patient',
      email: 'sms.patient@bloodweb.org',
      password: 'Password123',
      role: 'patient',
      phone: '+1555000888',
      city: 'Austin',
      bloodGroup: 'O+',
    });
    expect(patReg.status).toBe(201);
    const pTok = patReg.body.data.token;

    const admLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@bloodweb.demo',
      password: 'Bloodweb@2026',
    });
    expect(admLogin.status).toBe(200);
    const aTok = admLogin.body.data.token;

    // Normal request with string 'false' from FormData must remain isEmergency: false
    const normalReqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${pTok}`)
      .field('patientName', 'Normal Request Patient')
      .field('bloodGroup', 'O+')
      .field('componentType', 'Whole Blood')
      .field('requiredUnits', '1')
      .field('hospitalName', 'Test Mercy Hospital')
      .field('city', 'Austin')
      .field('requiredDate', new Date(Date.now() + 86400000).toISOString())
      .field('urgencyLevel', 'Normal')
      .field('isEmergency', 'false')
      .field('contactPhone', '+1555000222');

    expect(normalReqRes.status).toBe(201);
    expect(normalReqRes.body.data.bloodRequest.isEmergency).toBe(false);

    const newReqId = normalReqRes.body.data.bloodRequest._id;

    // Admin / Blood Bank sends SMS alert to patient and matched donors
    const smsRes = await request(app)
      .post(`/api/requests/${newReqId}/send-sms`)
      .set('Authorization', `Bearer ${aTok}`)
      .send({ target: 'both', message: 'Please report to blood bank desk.' });

    expect(smsRes.status).toBe(200);
    expect(smsRes.body.data.sentCount).toBeGreaterThanOrEqual(1);

    const logsRes = await request(app)
      .get(`/api/requests/${newReqId}/sms-logs`)
      .set('Authorization', `Bearer ${aTok}`);

    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.smsLogs.length).toBeGreaterThanOrEqual(1);
    expect(logsRes.body.data.smsLogs[0].message).toContain('Please report to blood bank desk.');
  });
});
