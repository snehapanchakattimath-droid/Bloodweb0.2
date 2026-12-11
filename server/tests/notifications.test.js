import http from 'http';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { initTrackingSocket } from '../services/trackingSocket.js';

let mongod;
let httpServer;
let serverUrl;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await DonorProfile.init();
  await Notification.init();

  httpServer = http.createServer(app);
  initTrackingSocket(httpServer);
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', resolve);
  });
  serverUrl = `http://127.0.0.1:${httpServer.address().port}`;
});

afterAll(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await disconnectDB();
  if (mongod) {
    await mongod.stop();
  }
});

async function createDonor({ name, email, bloodGroup, lng, lat, lastDonationDaysAgo = 120, available = true }) {
  const passwordHash = await bcrypt.hash('Password123', 10);
  const user = await User.create({
    fullName: name,
    email,
    passwordHash,
    role: 'donor',
    phone: '+1555999000',
    city: 'Austin',
    status: 'active',
    isVerified: true,
  });

  await DonorProfile.create({
    userId: user._id,
    age: 27,
    gender: 'male',
    bloodGroup,
    city: 'Austin',
    location: { type: 'Point', coordinates: [lng, lat] },
    availabilityStatus: available ? 'available' : 'unavailable',
    medicalEligibility: { screeningStatus: 'eligible', disclaimerAccepted: true },
    privacySettings: { consentToShareContact: false, emergencyNotificationOptIn: true },
    lastDonationDate:
      lastDonationDaysAgo === null
        ? undefined
        : new Date(Date.now() - lastDonationDaysAgo * 24 * 60 * 60 * 1000),
  });

  const login = await request(app).post('/api/auth/login').send({ email, password: 'Password123' });
  return { user, token: login.body.data.token };
}

describe('Patient-to-Donor Notification Flow, 2dsphere Matching, Rate Limits & Idempotency', () => {
  let patientToken;
  let patientUserId;
  let nearDonor;
  let midDonor;
  let recentDonor;
  let farDonor;

  it('sets up patient and donors at distinct distances and donation histories', async () => {
    const patRes = await request(app).post('/api/auth/register').send({
      fullName: 'Elena Vance',
      email: 'elena.patient@bloodweb.org',
      password: 'Password123',
      role: 'patient',
      phone: '+15558887777',
      city: 'Austin',
      bloodGroup: 'A+',
    });
    expect(patRes.status).toBe(201);
    patientToken = patRes.body.data.token;
    patientUserId = patRes.body.data.user._id;

    // Hospital reference point: 30.2672, -97.7431
    // Near eligible donor (~2 km north)
    nearDonor = await createDonor({
      name: 'Liam Carter',
      email: 'liam.near@bloodweb.org',
      bloodGroup: 'O-',
      lat: 30.285,
      lng: -97.7431,
      lastDonationDaysAgo: 100,
    });

    // Mid-range eligible donor (~20 km north, outside 15km but inside 30km)
    midDonor = await createDonor({
      name: 'Maya Brooks',
      email: 'maya.mid@bloodweb.org',
      bloodGroup: 'A+',
      lat: 30.447,
      lng: -97.7431,
      lastDonationDaysAgo: 95,
    });

    // Ineligible donor (donated only 30 days ago, < 90 days)
    recentDonor = await createDonor({
      name: 'Noah Recent',
      email: 'noah.recent@bloodweb.org',
      bloodGroup: 'O-',
      lat: 30.27,
      lng: -97.7431,
      lastDonationDaysAgo: 30,
    });

    // Far donor (~50 km north, outside 30km)
    farDonor = await createDonor({
      name: 'Zoe Far',
      email: 'zoe.far@bloodweb.org',
      bloodGroup: 'O-',
      lat: 30.72,
      lng: -97.7431,
      lastDonationDaysAgo: 150,
    });
  });

  it('matches within 15km, enforces 90-day eligibility, protects patient privacy, and pushes via Socket.IO', async () => {
    const donorSocket = ioClient(serverUrl, {
      auth: { token: nearDonor.token },
      transports: ['websocket'],
    });
    await new Promise((resolve) => donorSocket.on('connect', resolve));
    const liveNotifPromise = new Promise((resolve) => {
      donorSocket.once('notification:new', resolve);
    });

    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientName: 'Elena Vance',
        bloodGroup: 'A+',
        componentType: 'Packed Red Blood Cells',
        requiredUnits: 1,
        hospitalName: 'Central Austin Medical',
        city: 'Austin',
        hospitalLat: 30.2672,
        hospitalLng: -97.7431,
        requiredDate: '2026-12-20',
        neededByTime: '14:30',
        urgencyLevel: 'Critical',
        contactPhone: '+15558887777',
      });
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.data.bloodRequest._id;

    // Only nearDonor (within 15km & >90 days) matched; recentDonor (<90 days) & midDonor (>15km) excluded
    expect(reqRes.body.data.notifiedDonorsCount).toBe(1);

    const liveNotif = await liveNotifPromise;
    expect(liveNotif.type).toBe('NEW_REQUEST');
    expect(liveNotif.urgency).toBe('critical');
    donorSocket.disconnect();

    const dbNotif = await Notification.findOne({
      user_id: nearDonor.user._id,
      request_id: requestId,
      type: 'NEW_REQUEST',
    }).lean();
    expect(dbNotif).toBeTruthy();
    expect(dbNotif.is_read).toBe(false);
    expect(dbNotif.action_status).toBe('pending');
    expect(dbNotif.payload.hospital).toBe('Central Austin Medical');
    expect(dbNotif.payload.units).toBe(1);
    expect(dbNotif.payload.distance).toBeTruthy();
    expect(dbNotif.expires_at).toBeTruthy();

    // Privacy: never include patient phone or full name ("Elena Vance")
    expect(dbNotif.message).toContain('Elena');
    expect(dbNotif.message).not.toContain('Vance');
    expect(dbNotif.message).not.toContain('5558887777');
    expect(JSON.stringify(dbNotif.payload)).not.toContain('5558887777');
    expect(JSON.stringify(dbNotif.payload)).not.toContain('Vance');

    // Verify TTL index exists on expires_at
    const indexes = await Notification.collection.indexes();
    const ttlIdx = indexes.find((idx) => idx.key?.expires_at === 1);
    expect(ttlIdx).toBeTruthy();
    expect(ttlIdx.expireAfterSeconds).toBe(0);

    // Recent donor (<90d) received 0 NEW_REQUEST alerts
    const recentNotifCount = await Notification.countDocuments({
      user_id: recentDonor.user._id,
      type: 'NEW_REQUEST',
    });
    expect(recentNotifCount).toBe(0);

    // Unread-count & query filtering
    const countRes = await request(app)
      .get('/api/notifications/unread-count')
      .set('Authorization', `Bearer ${nearDonor.token}`);
    expect(countRes.status).toBe(200);
    expect(countRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);

    const unreadList = await request(app)
      .get('/api/notifications?limit=30&unread=true')
      .set('Authorization', `Bearer ${nearDonor.token}`);
    expect(unreadList.status).toBe(200);
    expect(unreadList.body.data.notifications.some((n) => String(n._id) === String(dbNotif._id))).toBe(true);
  });

  it('widens 2dsphere search to 30km when no eligible donors exist within 15km', async () => {
    // Hospital at 30.40, -97.7431 -> nearDonor is ~12.8km away so temporarily mark nearDonor unavailable
    await DonorProfile.updateOne(
      { userId: nearDonor.user._id },
      { $set: { availabilityStatus: 'unavailable' } }
    );

    // Hospital at 30.65, -97.7431 -> midDonor (30.447) is ~22.5km (inside 30km, outside 15km), farDonor (30.72) is ~7.8km -> test around 30.28, -97.7431 where midDonor is ~18.5km and farDonor is ~49km!
    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientName: 'Elena Vance',
        bloodGroup: 'A+',
        componentType: 'Whole Blood',
        requiredUnits: 1,
        hospitalName: 'North Regional Center',
        city: 'Austin',
        hospitalLat: 30.28,
        hospitalLng: -97.7431,
        requiredDate: '2026-12-21',
        urgencyLevel: 'Urgent',
        contactPhone: '+15558887777',
      });
    expect(reqRes.status).toBe(201);
    expect(reqRes.body.data.notifiedDonorsCount).toBe(1);

    const midNotif = await Notification.findOne({
      user_id: midDonor.user._id,
      request_id: reqRes.body.data.bloodRequest._id,
      type: 'NEW_REQUEST',
    }).lean();
    expect(midNotif).toBeTruthy();

    const farNotif = await Notification.findOne({
      user_id: farDonor.user._id,
      request_id: reqRes.body.data.bloodRequest._id,
    }).lean();
    expect(farNotif).toBeNull();

    // Restore nearDonor availability
    await DonorProfile.updateOne(
      { userId: nearDonor.user._id },
      { $set: { availabilityStatus: 'available' } }
    );
  });

  it('enforces ObjectId validation, ownership checks, idempotent respond, and REQUEST_FULFILLED closure', async () => {
    const notif = await Notification.findOne({
      user_id: nearDonor.user._id,
      type: 'NEW_REQUEST',
      action_status: 'pending',
    }).lean();
    expect(notif).toBeTruthy();

    // Invalid ObjectId -> 400
    const badId = await request(app)
      .post('/api/notifications/invalid-id/respond')
      .set('Authorization', `Bearer ${nearDonor.token}`)
      .send({ action: 'accept' });
    expect(badId.status).toBe(400);

    // Other user cannot read or respond -> 403
    const wrongOwnerRead = await request(app)
      .patch(`/api/notifications/${notif._id}/read`)
      .set('Authorization', `Bearer ${midDonor.token}`);
    expect(wrongOwnerRead.status).toBe(403);

    const wrongOwnerRespond = await request(app)
      .post(`/api/notifications/${notif._id}/respond`)
      .set('Authorization', `Bearer ${midDonor.token}`)
      .send({ action: 'accept' });
    expect(wrongOwnerRespond.status).toBe(403);

    // First tap: "I can donate" (accept)
    const accept1 = await request(app)
      .post(`/api/notifications/${notif._id}/respond`)
      .set('Authorization', `Bearer ${nearDonor.token}`)
      .send({ action: 'accept' });
    expect(accept1.status).toBe(200);
    expect(accept1.body.data.offerCreated).toBe(true);
    expect(accept1.body.data.requestStatus).toBe('Fulfilled');

    // Second tap (double tap): idempotent, no duplicate offer or duplicate DONOR_OFFER
    const accept2 = await request(app)
      .post(`/api/notifications/${notif._id}/respond`)
      .set('Authorization', `Bearer ${nearDonor.token}`)
      .send({ action: 'accept' });
    expect(accept2.status).toBe(200);
    expect(accept2.body.data.alreadyResponded).toBe(true);
    expect(accept2.body.data.offerCreated).toBe(false);

    const offerNotifs = await Notification.find({
      user_id: patientUserId,
      request_id: notif.request_id,
      type: 'DONOR_OFFER',
    }).lean();
    expect(offerNotifs.length).toBe(1);

    const fulfilledNotifs = await Notification.find({
      request_id: notif.request_id,
      type: 'REQUEST_FULFILLED',
    }).lean();
    expect(fulfilledNotifs.length).toBeGreaterThanOrEqual(2);

    const updatedReq = await BloodRequest.findById(notif.request_id).lean();
    expect(updatedReq.status).toBe('Fulfilled');
    expect(updatedReq.donorResponses.filter((d) => d.status === 'accepted').length).toBe(1);

    // Decline path on midDonor's pending notification
    const midNotif = await Notification.findOne({
      user_id: midDonor.user._id,
      type: 'NEW_REQUEST',
      action_status: 'pending',
    }).lean();
    const decRes = await request(app)
      .post(`/api/notifications/${midNotif._id}/respond`)
      .set('Authorization', `Bearer ${midDonor.token}`)
      .send({ action: 'decline' });
    expect(decRes.status).toBe(200);
    expect(decRes.body.data.notification.action_status).toBe('declined');
  });

  it('enforces max 3 open requests per patient and max 5 non-urgent alerts per donor per day', async () => {
    // Currently patient has 1 open request (North Regional Center); create 2 more -> total 3 open
    const makeReq = (hosp) =>
      request(app)
        .post('/api/requests')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({
          patientName: 'Elena Vance',
          bloodGroup: 'A+',
          componentType: 'Packed Red Blood Cells',
          requiredUnits: 1,
          hospitalName: hosp,
          city: 'Austin',
          hospitalLat: 30.2672,
          hospitalLng: -97.7431,
          requiredDate: '2026-12-22',
          urgencyLevel: 'Normal',
          contactPhone: '+15558887777',
        });

    const r2 = await makeReq('Hospital Beta');
    expect(r2.status).toBe(201);
    const r3 = await makeReq('Hospital Gamma');
    expect(r3.status).toBe(201);

    // 4th open request -> 429
    const r4 = await makeReq('Hospital Delta');
    expect(r4.status).toBe(429);

    // Register a second patient to test 5 non-urgent alerts/donor/day cap
    const pat2Res = await request(app).post('/api/auth/register').send({
      fullName: 'Samir Rao',
      email: 'samir.pat2@bloodweb.org',
      password: 'Password123',
      role: 'patient',
      phone: '+15557776666',
      city: 'Austin',
      bloodGroup: 'A+',
    });
    const pat2Token = pat2Res.body.data.token;

    // nearDonor already received 2 normal alerts (Hospital Beta & Hospital Gamma). Seed 3 more today = 5 total.
    await Notification.insertMany(
      [1, 2, 3].map((i) => ({
        recipientUserId: nearDonor.user._id,
        user_id: nearDonor.user._id,
        type: 'NEW_REQUEST',
        urgency: 'normal',
        title: `Test ${i}`,
        message: `Test ${i}`,
      }))
    );

    const normalOverCap = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${pat2Token}`)
      .send({
        patientName: 'Samir Rao',
        bloodGroup: 'O-',
        componentType: 'Whole Blood',
        requiredUnits: 1,
        hospitalName: 'Hospital Epsilon',
        city: 'Austin',
        hospitalLat: 30.2672,
        hospitalLng: -97.7431,
        requiredDate: '2026-12-23',
        urgencyLevel: 'Normal',
        contactPhone: '+15557776666',
      });
    expect(normalOverCap.status).toBe(201);
    const skippedNotif = await Notification.findOne({
      user_id: nearDonor.user._id,
      request_id: normalOverCap.body.data.bloodRequest._id,
    }).lean();
    expect(skippedNotif).toBeNull();

    // Critical request still notifies nearDonor even after 5 non-urgent alerts
    const criticalReq = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${pat2Token}`)
      .send({
        patientName: 'Samir Rao',
        bloodGroup: 'O-',
        componentType: 'Whole Blood',
        requiredUnits: 1,
        hospitalName: 'Hospital Emergency',
        city: 'Austin',
        hospitalLat: 30.2672,
        hospitalLng: -97.7431,
        requiredDate: '2026-12-23',
        urgencyLevel: 'Critical',
        contactPhone: '+15557776666',
      });
    expect(criticalReq.status).toBe(201);
    const critNotif = await Notification.findOne({
      user_id: nearDonor.user._id,
      request_id: criticalReq.body.data.bloodRequest._id,
    }).lean();
    expect(critNotif).toBeTruthy();
  });

  it('falls back to case-insensitive city matching when geo search finds no donors (e.g. unmapped city)', async () => {
    const belagaviPatRes = await request(app).post('/api/auth/register').send({
      fullName: 'Meera Joshi',
      email: 'meera.belagavi@bloodweb.org',
      password: 'Password123',
      role: 'patient',
      phone: '+15556665555',
      city: 'Belagavi',
      bloodGroup: 'O+',
    });
    expect(belagaviPatRes.status).toBe(201);
    const belagaviPatientToken = belagaviPatRes.body.data.token;

    const belagaviCompatible = await createDonor({
      name: 'Asha Kulkarni',
      email: 'asha.belagavi@bloodweb.org',
      bloodGroup: 'O+',
      lat: 15.8497,
      lng: 74.4977,
      lastDonationDaysAgo: 120,
    });
    await DonorProfile.updateOne(
      { userId: belagaviCompatible.user._id },
      { $set: { city: 'Belagavi' } }
    );

    const belagaviIncompatible = await createDonor({
      name: 'Rohan Patil',
      email: 'rohan.belagavi@bloodweb.org',
      bloodGroup: 'AB+',
      lat: 15.8497,
      lng: 74.4977,
      lastDonationDaysAgo: 120,
    });
    await DonorProfile.updateOne(
      { userId: belagaviIncompatible.user._id },
      { $set: { city: 'Belagavi' } }
    );

    // Patient submits request in Belagavi without explicit GPS coordinates (falls back to Austin coords, so $near finds 0)
    const reqRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${belagaviPatientToken}`)
      .send({
        patientName: 'Meera Joshi',
        bloodGroup: 'O+',
        componentType: 'Packed Red Blood Cells',
        requiredUnits: 2,
        hospitalName: 'KLES Hospital',
        city: 'belagavi',
        requiredDate: '2026-12-24',
        urgencyLevel: 'Normal',
        contactPhone: '+15558887777',
      });

    expect(reqRes.status).toBe(201);
    expect(reqRes.body.data.notifiedDonorsCount).toBe(1);

    const compatNotif = await Notification.findOne({
      user_id: belagaviCompatible.user._id,
      request_id: reqRes.body.data.bloodRequest._id,
      type: 'NEW_REQUEST',
    }).lean();
    expect(compatNotif).toBeTruthy();

    const incompatNotif = await Notification.findOne({
      user_id: belagaviIncompatible.user._id,
      request_id: reqRes.body.data.bloodRequest._id,
      type: 'NEW_REQUEST',
    }).lean();
    expect(incompatNotif).toBeNull();
  });
});
