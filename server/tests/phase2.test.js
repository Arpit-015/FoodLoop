import './setupEnv.js';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import http from 'http';

import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../app.js';
import { initSocket } from '../config/socket.js';
import { seedDatabase } from '../scripts/seed.js';
import Donation from '../models/Donation.js';
import User from '../models/User.js';
import {
  DELIVERY_STATUSES,
  DONATION_STATUSES,
  REQUEST_STATUSES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';

// Valid 1x1 transparent PNG bytes for multipart upload tests
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

let app;
let server;
let adminToken;
let donorToken;
let ngoToken;
let ngo2Token;
let volunteerToken;
let volunteer2Token;
let pendingDonorToken;
let pendingNgoToken;
let pendingDonorId;
let donorId;
let ngoId;
let volunteerId;

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  return res.body;
}

before(async () => {
  await connectDB();
  await Promise.all([User.init(), Donation.init()]);
  await seedDatabase({ clearExisting: true });

  app = createApp();
  server = http.createServer(app);
  initSocket(server);

  const adminLogin = await loginAs('admin@foodloop.local', 'Admin@123');
  const donorLogin = await loginAs('donor@foodloop.local', 'Donor@123');
  const ngoLogin = await loginAs('ngo@foodloop.local', 'Ngo@123');
  const ngo2Login = await loginAs('shelter@foodloop.local', 'Ngo@123');
  const volLogin = await loginAs('volunteer@foodloop.local', 'Volunteer@123');
  const vol2Login = await loginAs('volunteer2@foodloop.local', 'Volunteer@123');
  const pDonorLogin = await loginAs('pending.donor@foodloop.local', 'Donor@123');
  const pNgoLogin = await loginAs('pending.ngo@foodloop.local', 'Ngo@123');

  adminToken = adminLogin.token;
  donorToken = donorLogin.token;
  donorId = donorLogin.user._id;
  ngoToken = ngoLogin.token;
  ngoId = ngoLogin.user._id;
  ngo2Token = ngo2Login.token;
  volunteerToken = volLogin.token;
  volunteerId = volLogin.user._id;
  volunteer2Token = vol2Login.token;
  pendingDonorToken = pDonorLogin.token;
  pendingDonorId = pDonorLogin.user._id;
  pendingNgoToken = pNgoLogin.token;
});

after(async () => {
  if (server && server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
});

describe('Phase 2: Verification Gate, Food Safety, Uploads & Discovery', () => {
  it('blocks unverified donors and NGOs until admin verifies them', async () => {
    const futureDeadline = new Date(Date.now() + 5 * 3600 * 1000).toISOString();
    const prepTime = new Date(Date.now() - 30 * 60 * 1000).toISOString();

    const unverifiedCreate = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${pendingDonorToken}`)
      .send({
        foodName: 'Croissant Batch',
        category: 'bakery_dairy',
        foodType: 'veg',
        quantity: 20,
        unit: 'boxes',
        estimatedMeals: 40,
        preparationTime: prepTime,
        consumeBefore: futureDeadline,
        storageCondition: 'room_temperature_dry',
        safetyDeclaration: { donorConfirmed: true },
        pickupAddress: { street: '12 4th Main', city: 'Bengaluru' },
        location: { type: 'Point', coordinates: [77.5838, 12.9308] }
      });

    assert.equal(unverifiedCreate.status, 403);
    assert.equal(unverifiedCreate.body.error.code, 'VERIFICATION_REQUIRED');

    const verifyRes = await request(app)
      .patch(`/api/admin/users/${pendingDonorId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verificationStatus: VERIFICATION_STATUSES.VERIFIED,
        verificationNotes: 'FSSAI verified.'
      });

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.user.verificationStatus, VERIFICATION_STATUSES.VERIFIED);

    const verifiedCreate = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${pendingDonorToken}`)
      .send({
        foodName: 'Croissant Batch',
        category: 'bakery_dairy',
        foodType: 'veg',
        quantity: 20,
        unit: 'boxes',
        estimatedMeals: 40,
        preparationTime: prepTime,
        consumeBefore: futureDeadline,
        storageCondition: 'room_temperature_dry',
        safetyDeclaration: { donorConfirmed: true },
        pickupAddress: { street: '12 4th Main', city: 'Bengaluru' },
        location: { type: 'Point', coordinates: [77.5838, 12.9308] }
      });

    assert.equal(verifiedCreate.status, 201);

    const unverifiedNgoReq = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${pendingNgoToken}`)
      .send({
        donationId: verifiedCreate.body.donation._id,
        requestedQuantity: 5
      });

    assert.equal(unverifiedNgoReq.status, 403);
    assert.equal(unverifiedNgoReq.body.error.code, 'VERIFICATION_REQUIRED');
  });

  it('supports donation creation with multipart image upload and rejects invalid file types', async () => {
    const futureDeadline = new Date(Date.now() + 6 * 3600 * 1000).toISOString();
    const prepTime = new Date(Date.now() - 20 * 60 * 1000).toISOString();

    const badUpload = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .field('foodName', 'Bad Upload Meal')
      .field('category', 'cooked_meals')
      .field('foodType', 'veg')
      .field('quantity', '10')
      .field('unit', 'meals')
      .field('preparationTime', prepTime)
      .field('consumeBefore', futureDeadline)
      .field('storageCondition', 'hot_above_60c')
      .field('donorConfirmed', 'true')
      .field('pickupAddress', JSON.stringify({ street: '42 Church St', city: 'Bengaluru' }))
      .field('location', JSON.stringify({ type: 'Point', coordinates: [77.6066, 12.9756] }))
      .attach('images', Buffer.from('not an image'), {
        filename: 'evil.txt',
        contentType: 'text/plain'
      });

    assert.equal(badUpload.status, 400);

    const goodUpload = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .field('foodName', 'South Indian Thali Surplus')
      .field('description', 'Freshly packed veg thalis')
      .field('category', 'cooked_meals')
      .field('foodType', 'veg')
      .field('quantity', '50')
      .field('unit', 'meals')
      .field('estimatedMeals', '50')
      .field('preparationTime', prepTime)
      .field('consumeBefore', futureDeadline)
      .field('storageCondition', 'hot_above_60c')
      .field('allergens', 'dairy')
      .field('donorConfirmed', 'true')
      .field('pickupAddress', JSON.stringify({ street: '42 Church St', city: 'Bengaluru' }))
      .field('location', JSON.stringify({ type: 'Point', coordinates: [77.6066, 12.9756] }))
      .attach('images', TINY_PNG_BUFFER, {
        filename: 'thali.png',
        contentType: 'image/png'
      });

    assert.equal(goodUpload.status, 201);
    assert.equal(goodUpload.body.donation.images.length, 1);
    assert.ok(goodUpload.body.donation.images[0].url.startsWith('/uploads/donations/'));
    assert.ok(goodUpload.body.safetyDisclaimer.includes('cannot test, verify, or certify'));

    const staticRes = await request(app).get(goodUpload.body.donation.images[0].url);
    assert.equal(staticRes.status, 200);
  });

  it('auto-expires overdue donations and blocks requests on expired listings', async () => {
    const expiredDonation = await Donation.create({
      donor: donorId,
      foodName: 'Past Deadline Rice',
      category: 'cooked_meals',
      foodType: 'veg',
      quantity: 15,
      remainingQuantity: 15,
      unit: 'meals',
      estimatedMeals: 15,
      preparationTime: new Date(Date.now() - 4 * 3600 * 1000),
      consumeBefore: new Date(Date.now() - 5 * 60 * 1000),
      storageCondition: 'hot_above_60c',
      safetyDeclaration: { donorConfirmed: true },
      pickupAddress: { street: '42 Church St', city: 'Bengaluru' },
      location: { type: 'Point', coordinates: [77.6066, 12.9756] },
      status: DONATION_STATUSES.AVAILABLE
    });

    const reqExpired = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationId: expiredDonation._id.toString(),
        requestedQuantity: 5
      });

    assert.equal(reqExpired.status, 400);
    assert.equal(reqExpired.body.error.code, 'DONATION_EXPIRED');

    const refreshed = await Donation.findById(expiredDonation._id);
    assert.equal(refreshed.status, DONATION_STATUSES.EXPIRED);
  });

  it('performs geospatial filtering and returns explainable NGO smart matches', async () => {
    const geoRes = await request(app).get(
      '/api/donations?lat=12.9716&lng=77.6000&radiusKm=10&sort=distance'
    );
    assert.equal(geoRes.status, 200);
    assert.ok(geoRes.body.donations.length > 0);
    assert.ok(typeof geoRes.body.donations[0].distanceKm === 'number');

    const matchRes = await request(app)
      .get('/api/donations/matches')
      .set('Authorization', `Bearer ${ngoToken}`);

    assert.equal(matchRes.status, 200);
    assert.ok(matchRes.body.matches.length > 0);
    const first = matchRes.body.matches[0];
    assert.ok(first.matchScore.totalScore >= 0 && first.matchScore.totalScore <= 100);
    assert.ok(first.matchScore.explanation.includes('Safety checks passed'));
  });
});

describe('Phase 2: End-to-End Claiming, Concurrency Guard, Delivery, Review, Report & Analytics', () => {
  let workflowDonationId;
  let req1Id;
  let req2Id;
  let delivery1Id;
  let reportId;

  it('runs complete partial/full claim workflow with concurrency and over-claim protection', async () => {
    const futureDeadline = new Date(Date.now() + 4 * 3600 * 1000).toISOString();
    const prepTime = new Date(Date.now() - 25 * 60 * 1000).toISOString();

    const createRes = await request(app)
      .post('/api/donations')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        foodName: 'E2E Millet Khichdi Batch',
        category: 'cooked_meals',
        foodType: 'veg',
        quantity: 50,
        unit: 'meals',
        estimatedMeals: 50,
        preparationTime: prepTime,
        consumeBefore: futureDeadline,
        storageCondition: 'hot_above_60c',
        allergens: ['none'],
        safetyDeclaration: { donorConfirmed: true },
        pickupAddress: { street: '42 Church St', city: 'Bengaluru' },
        location: { type: 'Point', coordinates: [77.6066, 12.9756] }
      });

    assert.equal(createRes.status, 201);
    workflowDonationId = createRes.body.donation._id;

    // NGO 1 requests 20
    const r1 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationId: workflowDonationId,
        requestedQuantity: 20,
        purposeNote: 'Evening meal drive',
        beneficiaryCount: 20,
        needsVolunteerDelivery: true
      });
    assert.equal(r1.status, 201);
    req1Id = r1.body.request._id;

    // Duplicate active request from NGO 1 must fail
    const dup = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationId: workflowDonationId,
        requestedQuantity: 10
      });
    assert.equal(dup.status, 409);

    // Donor approves NGO 1 for 20 -> remainingQuantity = 30, status = reserved
    const approve1 = await request(app)
      .patch(`/api/requests/${req1Id}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ action: 'approve', donorResponseNote: 'Ready at gate' });

    assert.equal(approve1.status, 200);
    assert.equal(approve1.body.remainingQuantity, 30);
    assert.ok(approve1.body.delivery);
    delivery1Id = approve1.body.delivery._id;

    // NGO 2 over-claiming 40 (> 30 remaining) must fail
    const overClaim = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${ngo2Token}`)
      .send({
        donationId: workflowDonationId,
        requestedQuantity: 40
      });
    assert.equal(overClaim.status, 400);

    // NGO 2 claims remaining 30
    const r2 = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${ngo2Token}`)
      .send({
        donationId: workflowDonationId,
        requestedQuantity: 30,
        needsVolunteerDelivery: false
      });
    assert.equal(r2.status, 201);
    req2Id = r2.body.request._id;

    const approve2 = await request(app)
      .patch(`/api/requests/${req2Id}/respond`)
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ action: 'approve' });
    assert.equal(approve2.status, 200);
    assert.equal(approve2.body.remainingQuantity, 0);

    // Volunteer 1 accepts Delivery 1; Volunteer 2 concurrent claim gets 409
    const accept1 = await request(app)
      .post(`/api/deliveries/${delivery1Id}/accept`)
      .set('Authorization', `Bearer ${volunteerToken}`);
    assert.equal(accept1.status, 200);
    assert.equal(accept1.body.delivery.status, DELIVERY_STATUSES.ASSIGNED);

    const accept2 = await request(app)
      .post(`/api/deliveries/${delivery1Id}/accept`)
      .set('Authorization', `Bearer ${volunteer2Token}`);
    assert.equal(accept2.status, 409);

    // Donor confirms pickup handoff
    const pickupConfirm = await request(app)
      .patch(`/api/deliveries/${delivery1Id}/donor-pickup-confirm`)
      .set('Authorization', `Bearer ${donorToken}`);
    assert.equal(pickupConfirm.status, 200);
    assert.equal(pickupConfirm.body.delivery.donorPickupConfirmed, true);

    // Volunteer updates picked_up -> delivered with proof photo
    const pickedRes = await request(app)
      .patch(`/api/deliveries/${delivery1Id}/status`)
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({ status: DELIVERY_STATUSES.PICKED_UP, notes: 'Picked up hot' });
    assert.equal(pickedRes.status, 200);

    const deliveredRes = await request(app)
      .patch(`/api/deliveries/${delivery1Id}/status`)
      .set('Authorization', `Bearer ${volunteerToken}`)
      .field('status', DELIVERY_STATUSES.DELIVERED)
      .field('notes', 'Handed over to NGO')
      .attach('proof', TINY_PNG_BUFFER, {
        filename: 'proof.png',
        contentType: 'image/png'
      });
    assert.equal(deliveredRes.status, 200);
    assert.equal(deliveredRes.body.delivery.status, DELIVERY_STATUSES.DELIVERED);
    assert.ok(deliveredRes.body.delivery.proofOfDelivery.url.startsWith('/uploads/proofs/'));

    // Both NGOs confirm receipt
    const confirm1 = await request(app)
      .patch(`/api/requests/${req1Id}/confirm-receipt`)
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({ receiptSafetyFeedback: 'Temperature good and clean.' });
    assert.equal(confirm1.status, 200);
    assert.equal(confirm1.body.request.status, REQUEST_STATUSES.FULFILLED);

    const confirm2 = await request(app)
      .patch(`/api/requests/${req2Id}/confirm-receipt`)
      .set('Authorization', `Bearer ${ngo2Token}`)
      .send({ receiptSafetyFeedback: 'Collected directly in sealed trays.' });
    assert.equal(confirm2.status, 200);

    const finalDonation = await request(app).get(`/api/donations/${workflowDonationId}`);
    assert.equal(finalDonation.status, 200);
    assert.equal(finalDonation.body.donation.status, DONATION_STATUSES.DELIVERED);
  });

  it('supports post-delivery reviews and updates user ratings', async () => {
    const revRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationId: workflowDonationId,
        deliveryId: delivery1Id,
        requestId: req1Id,
        revieweeId: volunteerId,
        rating: 4,
        timelinessRating: 5,
        comment: 'Prompt and courteous delivery!'
      });

    assert.equal(revRes.status, 201);
    assert.equal(revRes.body.review.rating, 4);

    // Duplicate review fails
    const dupRev = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        donationId: workflowDonationId,
        revieweeId: volunteerId,
        rating: 5
      });
    assert.equal(dupRev.status, 409);

    const volProfile = await request(app).get(`/api/users/${volunteerId}/public`);
    assert.equal(volProfile.status, 200);
    assert.equal(volProfile.body.user.totalRatings, 2);
    assert.equal(volProfile.body.user.averageRating, 4.5);
  });

  it('handles safety reports, admin moderation, notifications, and analytics', async () => {
    const reportRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${ngoToken}`)
      .send({
        targetType: 'donation',
        targetId: workflowDonationId,
        reason: 'food_safety_concern',
        description: 'Testing safety report flagging and admin moderation flow.',
        severity: 'high'
      });

    assert.equal(reportRes.status, 201);
    reportId = reportRes.body.report._id;

    const flaggedDoc = await Donation.findById(workflowDonationId);
    assert.equal(flaggedDoc.isFlagged, true);

    const resolveRes = await request(app)
      .patch(`/api/admin/reports/${reportId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'resolved',
        adminNotes: 'Verified false alarm in test.',
        actionTaken: 'Unflagged after inspection',
        unflagDonation: true
      });
    assert.equal(resolveRes.status, 200);

    const unflaggedDoc = await Donation.findById(workflowDonationId);
    assert.equal(unflaggedDoc.isFlagged, false);

    // Notifications check
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${ngoToken}`);
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.notifications.length > 0);

    const markAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${ngoToken}`);
    assert.equal(markAll.status, 200);

    // Analytics check (public + admin + donor)
    const pubStats = await request(app).get('/api/analytics/public');
    assert.equal(pubStats.status, 200);
    assert.ok(pubStats.body.stats.totalDonations >= 7);
    assert.ok(pubStats.body.stats.successfulDeliveries >= 2);
    assert.ok(pubStats.body.stats.estimatedMealsRedistributed >= 200);

    const adminAnalytics = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminAnalytics.status, 200);
    assert.ok(Array.isArray(adminAnalytics.body.analytics.categoryBreakdown));
    assert.ok(Array.isArray(adminAnalytics.body.analytics.dailyTrend));

    const donorAnalytics = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${donorToken}`);
    assert.equal(donorAnalytics.status, 200);
    assert.equal(donorAnalytics.body.analytics.role, 'donor');
  });
});
