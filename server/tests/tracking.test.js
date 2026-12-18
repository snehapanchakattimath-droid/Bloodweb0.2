import http from 'http';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { Notification } from '../models/Notification.js';
import { TrackingAudit } from '../models/TrackingAudit.js';
import { THREE_HOURS_MS, TrackingSession } from '../models/TrackingSession.js';
import { User } from '../models/User.js';
import { seedDemoDatabase } from '../seeds/seedDemoData.js';
import { initTrackingSocket } from '../services/trackingSocket.js';

let mongod;
let httpServer;
let serverUrl;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await seedDemoDatabase({ clearExisting: true });

  httpServer = http.createServer(app);
  initTrackingSocket(httpServer);
  await new Promise((resolve) => {
    httpServer.listen(0, '127.0.0.1', resolve);
  });
  const addr = httpServer.address();
  serverUrl = `http://127.0.0.1:${addr.port}`;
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

describe('Live Donor Tracking API, Socket.IO, Privacy & Expiry', () => {
  let patientToken;
  let donorToken;
  let donor2Token;
  let hospitalToken;
  let adminToken;
  let outsiderPatientToken;
  let unlinkedHospitalToken;
  let requestIdNoShare;
  let requestIdLive;

  it('prepares user sessions and enforces session-mode cookie isolation', async () => {
    const [pLogin, dLogin, d2Login, hLogin, aLogin, unlinkedHLogin] = await Promise.all([
      request(app).post('/api/auth/login').send({ email: 'patient@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'donor@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'donor2@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'hospital@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'admin@bloodweb.demo', password: 'Bloodweb@2026' }),
      request(app).post('/api/auth/login').send({ email: 'pending.hospital@bloodweb.demo', password: 'Bloodweb@2026' }),
    ]);

    patientToken = pLogin.body.data.token;
    donorToken = dLogin.body.data.token;
    donor2Token = d2Login.body.data.token;
    hospitalToken = hLogin.body.data.token;
    adminToken = aLogin.body.data.token;
    unlinkedHospitalToken = unlinkedHLogin.body.data.token;

    // Register outsider patient
    const outsiderRes = await request(app).post('/api/auth/register').send({
      fullName: 'Outsider Patient',
      email: 'outsider.patient@bloodweb.org',
      password: 'Password123',
      role: 'patient',
      phone: '+1555099888',
      city: 'Austin',
      bloodGroup: 'B+',
    });
    expect(outsiderRes.status).toBe(201);
    outsiderPatientToken = outsiderRes.body.data.token;

    // X-Auth-Mode: session ignores shared cookies when no Bearer token is provided
    const cookieHeader = dLogin.headers['set-cookie'];
    const isolatedRes = await request(app)
      .get('/api/donors/me')
      .set('Cookie', cookieHeader)
      .set('X-Auth-Mode', 'session');
    expect(isolatedRes.status).toBe(401);

    // Without X-Auth-Mode: session, cookie works as before
    const cookieRes = await request(app).get('/api/donors/me').set('Cookie', cookieHeader);
    expect(cookieRes.status).toBe(200);
  });

  it('handles permission-off acceptance without storing or accepting location updates', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientName: 'Alex Rivera',
        bloodGroup: 'O-',
        componentType: 'Whole Blood',
        requiredUnits: 1,
        hospitalName: 'Demo St. Jude Regional Hospital',
        city: 'Austin',
        requiredDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'Urgent',
        contactPhone: '+15550120',
      });
    expect(createRes.status).toBe(201);
    requestIdNoShare = createRes.body.data.bloodRequest._id;

    // Donor accepts WITHOUT sharing live location or phone
    const acceptRes = await request(app)
      .post(`/api/donors/requests/${requestIdNoShare}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        response: 'accepted',
        shareContactWithRequester: false,
        shareLocation: false,
        locationPermissionStatus: 'declined',
      });
    expect(acceptRes.status).toBe(200);

    const session = await TrackingSession.findOne({ request_id: requestIdNoShare }).lean();
    expect(session).toBeTruthy();
    expect(session.sharing).toBe(false);
    expect(session.status).toBe('accepted');
    expect(session.last_location).toBeUndefined();

    // Audit records session_start and permission_choice
    const audits = await TrackingAudit.find({ request_id: requestIdNoShare }).lean();
    expect(audits.some((a) => a.event === 'session_start' && a.permission_choice === 'declined')).toBe(true);
    expect(audits.some((a) => a.event === 'permission_choice' && a.permission_choice === 'declined')).toBe(true);

    // Patient can view timeline without map/location; only donor first name shown & phone hidden
    const trackView = await request(app)
      .get(`/api/track/${requestIdNoShare}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(trackView.status).toBe(200);
    expect(trackView.body.data.session.sharing).toBe(false);
    expect(trackView.body.data.session.last_location).toBeNull();
    expect(trackView.body.data.session.donor.firstName).toBe('Jordan');
    expect(trackView.body.data.session.donor.phone).toBeNull();

    // Location POST rejected while sharing=false
    const locRes = await request(app)
      .post(`/api/track/${requestIdNoShare}/location`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ lat: 30.27, lng: -97.74 });
    expect(locRes.status).toBe(403);
  });

  it('enforces strict ObjectId validation and REST + Socket.IO access control', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientName: 'Live Tracking Patient',
        bloodGroup: 'A+',
        componentType: 'Packed Red Blood Cells',
        requiredUnits: 1,
        hospitalName: 'Demo St. Jude Regional Hospital',
        city: 'Austin',
        requiredDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'Critical',
        contactPhone: '+15550120',
      });
    expect(createRes.status).toBe(201);
    requestIdLive = createRes.body.data.bloodRequest._id;

    // Invalid ObjectId returns 400
    const badIdRes = await request(app)
      .get('/api/track/not-a-valid-object-id')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(badIdRes.status).toBe(400);

    // Donor accepts WITH live location sharing and phone consent
    const acceptRes = await request(app)
      .post(`/api/donors/requests/${requestIdLive}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        response: 'accepted',
        shareContactWithRequester: true,
        shareLocation: true,
        locationPermissionStatus: 'shared',
      });
    expect(acceptRes.status).toBe(200);

    // TRACKING_STARTED alert created for patient/hospital
    const startAlert = await Notification.findOne({
      relatedId: requestIdLive,
      type: 'TRACKING_STARTED',
    }).lean();
    expect(startAlert).toBeTruthy();

    // Allowed viewers: accepted donor, patient, linked hospital
    for (const tok of [donorToken, patientToken, hospitalToken]) {
      const ok = await request(app)
        .get(`/api/track/${requestIdLive}`)
        .set('Authorization', `Bearer ${tok}`);
      expect(ok.status).toBe(200);
      expect(ok.body.data.session.donor.firstName).toBe('Jordan');
      expect(ok.body.data.session.donor.phone).toBe('+1-555-0130');
    }

    // Forbidden viewers: other donor, outsider patient, unlinked hospital, admin
    for (const tok of [donor2Token, outsiderPatientToken, unlinkedHospitalToken, adminToken]) {
      const denied = await request(app)
        .get(`/api/track/${requestIdLive}`)
        .set('Authorization', `Bearer ${tok}`);
      expect(denied.status).toBe(403);
    }

    // Only donor can post location
    const patientPostLoc = await request(app)
      .post(`/api/track/${requestIdLive}/location`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ lat: 30.28, lng: -97.7431 });
    expect(patientPostLoc.status).toBe(403);

    // Socket.IO auth: unauthenticated connection fails
    await expect(
      new Promise((resolve, reject) => {
        const s = ioClient(serverUrl, { transports: ['websocket'] });
        s.on('connect', () => {
          s.disconnect();
          resolve('connected');
        });
        s.on('connect_error', (err) => {
          s.disconnect();
          reject(err);
        });
      })
    ).rejects.toThrow();

    // Socket.IO room authorization: outsider denied, patient allowed & receives live update
    const outsiderSocket = ioClient(serverUrl, {
      auth: { token: outsiderPatientToken },
      transports: ['websocket'],
    });
    const joinDenied = await new Promise((resolve) => {
      outsiderSocket.on('connect', () => {
        outsiderSocket.emit('join:track', requestIdLive, resolve);
      });
    });
    expect(joinDenied.ok).toBe(false);
    outsiderSocket.disconnect();

    const patientSocket = ioClient(serverUrl, {
      auth: { token: patientToken },
      transports: ['websocket'],
    });
    const joinOk = await new Promise((resolve) => {
      patientSocket.on('connect', () => {
        patientSocket.emit('join:track', requestIdLive, resolve);
      });
    });
    expect(joinOk.ok).toBe(true);

    const socketEventPromise = new Promise((resolve) => {
      patientSocket.once('tracking:update', resolve);
    });

    // Donor posts valid location ~1.5 km from Austin hospital (30.2672, -97.7431)
    const firstLocRes = await request(app)
      .post(`/api/track/${requestIdLive}/location`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ lat: 30.281, lng: -97.7431 });
    expect(firstLocRes.status).toBe(200);
    expect(firstLocRes.body.data.session.status).toBe('on_the_way');
    expect(firstLocRes.body.data.session.distance_meters).toBeGreaterThan(1000);

    const socketPayload = await socketEventPromise;
    expect(socketPayload.session.status).toBe('on_the_way');
    expect(socketPayload.session.last_location.coordinates).toEqual([-97.7431, 30.281]);
    patientSocket.disconnect();
  });

  it('validates coordinates, rate limits updates to 5s, rejects impossible jumps, and detects nearby & arrival', async () => {
    // Out-of-range coordinates rejected
    const badCoords = await request(app)
      .post(`/api/track/${requestIdLive}/location`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ lat: 95.1, lng: -97.7431 });
    expect(badCoords.status).toBe(400);

    // Immediate update within 5s rate-limited
    const rateLimited = await request(app)
      .post(`/api/track/${requestIdLive}/location`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ lat: 30.275, lng: -97.7431 });
    expect(rateLimited.status).toBe(429);

    // Backdate last_update_at by 6 seconds to simulate elapsed time
    await TrackingSession.updateOne(
      { request_id: requestIdLive },
      { $set: { last_update_at: new Date(Date.now() - 6000) } }
    );

    // Impossible jump (100+ km in 6 seconds) rejected
    const jumpRes = await request(app)
      .post(`/api/track/${requestIdLive}/location`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ lat: 31.5, lng: -97.7431 });
    expect(jumpRes.status).toBe(400);

    // Move within 1 km (~500m north of hospital 30.2672) after 60s of travel -> DONOR_NEARBY alert
    await TrackingSession.updateOne(
      { request_id: requestIdLive },
      { $set: { last_update_at: new Date(Date.now() - 60000) } }
    );
    const nearbyRes = await request(app)
      .post(`/api/track/${requestIdLive}/location`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ lat: 30.2717, lng: -97.7431 });
    expect(nearbyRes.status).toBe(200);
    expect(nearbyRes.body.data.session.status).toBe('on_the_way');
    expect(nearbyRes.body.data.session.distance_meters).toBeLessThanOrEqual(1000);

    const nearbyAlert = await Notification.findOne({
      relatedId: requestIdLive,
      type: 'DONOR_NEARBY',
    }).lean();
    expect(nearbyAlert).toBeTruthy();

    // Move within 100 m (e.g. 30.2676, -97.7431 -> ~44m) after 30s -> auto-marks arrived + DONOR_ARRIVED
    await TrackingSession.updateOne(
      { request_id: requestIdLive },
      { $set: { last_update_at: new Date(Date.now() - 30000) } }
    );
    const arriveRes = await request(app)
      .post(`/api/track/${requestIdLive}/location`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ lat: 30.2676, lng: -97.7431 });
    expect(arriveRes.status).toBe(200);
    expect(arriveRes.body.data.session.status).toBe('arrived');
    expect(arriveRes.body.data.session.eta_minutes).toBe(0);

    const arrivedAlert = await Notification.findOne({
      relatedId: requestIdLive,
      type: 'DONOR_ARRIVED',
    }).lean();
    expect(arrivedAlert).toBeTruthy();
  });

  it('deletes location on session completion and enforces 3-hour TTL expiry configuration', async () => {
    // Donor cannot mark completed
    const donorComplete = await request(app)
      .patch(`/api/track/${requestIdLive}/status`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ status: 'completed' });
    expect(donorComplete.status).toBe(403);

    // Patient (or hospital) marks donation completed -> deletes last_location & stops sharing
    const completeRes = await request(app)
      .patch(`/api/track/${requestIdLive}/status`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.session.status).toBe('completed');
    expect(completeRes.body.data.session.sharing).toBe(false);
    expect(completeRes.body.data.session.last_location).toBeNull();

    const dbSession = await TrackingSession.findOne({ request_id: requestIdLive }).lean();
    expect(dbSession.last_location).toBeUndefined();
    expect(dbSession.ended_at).toBeTruthy();

    // Verify 3-hour expiry timestamp & TTL index on expires_at
    const diffMs = new Date(dbSession.expires_at).getTime() - new Date(dbSession.started_at).getTime();
    expect(diffMs).toBeGreaterThanOrEqual(THREE_HOURS_MS - 2000);
    expect(diffMs).toBeLessThanOrEqual(THREE_HOURS_MS + 2000);

    const indexes = await TrackingSession.collection.indexes();
    const ttlIndex = indexes.find((idx) => idx.key?.expires_at === 1);
    expect(ttlIndex).toBeTruthy();
    expect(ttlIndex.expireAfterSeconds).toBe(0);

    // Audit includes session_end
    const endAudit = await TrackingAudit.findOne({
      request_id: requestIdLive,
      event: 'session_end',
    }).lean();
    expect(endAudit).toBeTruthy();
  });

  it('safely allows re-accepting when donor response was saved without a tracking session and avoids partial saves on failure', async () => {
    const createRes = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientName: 'Retry Accept Patient',
        bloodGroup: 'O-',
        componentType: 'Cryoprecipitate',
        requiredUnits: 1,
        hospitalName: 'Demo St. Jude Regional Hospital',
        city: 'Austin',
        requiredDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'Normal',
        contactPhone: '+15550120',
      });
    expect(createRes.status).toBe(201);
    const reqId = createRes.body.data.bloodRequest._id;

    // Simulate legacy partial-failure state: donorResponses already saved as accepted, but no TrackingSession exists
    const donorUser = await User.findOne({ email: 'donor@bloodweb.demo' }).lean();
    await BloodRequest.updateOne(
      { _id: reqId, 'donorResponses.donorUserId': donorUser._id },
      { $set: { 'donorResponses.$.status': 'accepted', 'donorResponses.$.respondedAt': new Date() } }
    );

    const retryAccept = await request(app)
      .post(`/api/donors/requests/${reqId}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        response: 'accepted',
        shareContactWithRequester: true,
        shareLocation: false,
      });
    expect(retryAccept.status).toBe(200);
    expect(retryAccept.body.data.trackingSession).toBeTruthy();

    const session = await TrackingSession.findOne({ request_id: reqId, donor_id: donorUser._id }).lean();
    expect(session).toBeTruthy();

    // Re-accepting again when session already exists succeeds idempotently without duplicate donor_response notifications
    const idempotentRetry = await request(app)
      .post(`/api/donors/requests/${reqId}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        response: 'accepted',
        shareContactWithRequester: true,
        shareLocation: false,
      });
    expect(idempotentRetry.status).toBe(200);

    const donorRespNotifs = await Notification.countDocuments({
      relatedId: reqId,
      type: 'donor_response',
    });
    expect(donorRespNotifs).toBe(1);

    // If another donor tries to accept while donor 1's tracking session is active -> 409 and donor 2 response stays 'notified'
    const donor2User = await User.findOne({ email: 'donor2@bloodweb.demo' }).lean();
    const hasDonor2 = await BloodRequest.exists({ _id: reqId, 'donorResponses.donorUserId': donor2User._id });
    if (hasDonor2) {
      const conflictAccept = await request(app)
        .post(`/api/donors/requests/${reqId}/respond`)
        .set('Authorization', `Bearer ${donor2Token}`)
        .send({ response: 'accepted' });
      expect(conflictAccept.status).toBe(409);

      const updatedReq = await BloodRequest.findById(reqId).lean();
      const d2Entry = updatedReq.donorResponses.find((d) => String(d.donorUserId) === String(donor2User._id));
      expect(d2Entry.status).toBe('notified');
    }
  });
});
