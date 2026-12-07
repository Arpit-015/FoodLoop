import './setupEnv.js';
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';

import { connectDB, disconnectDB } from '../config/db.js';
import { createApp } from '../app.js';
import User from '../models/User.js';
import Donation from '../models/Donation.js';
import DonationRequest from '../models/DonationRequest.js';
import Delivery from '../models/Delivery.js';
import {
  DONATION_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';
import {
  VALID_DONATION_TRANSITIONS,
  isValidTransition,
  isDonationExpired
} from '../utils/statusTransitions.js';

let app;

before(async () => {
  await connectDB();
  await Promise.all([
    User.init(),
    Donation.init(),
    DonationRequest.init(),
    Delivery.init()
  ]);
  app = createApp();
});

after(async () => {
  await disconnectDB();
});

describe('Phase 1: Health, Database Models & Geospatial Indexes', () => {
  it('GET /api/health reports connected database', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('registers 2dsphere indexes on User, Donation, and Delivery', async () => {
    const userIndexes = await User.collection.indexes();
    const donationIndexes = await Donation.collection.indexes();
    const deliveryIndexes = await Delivery.collection.indexes();

    assert.ok(userIndexes.some((idx) => idx.key?.location === '2dsphere'));
    assert.ok(donationIndexes.some((idx) => idx.key?.location === '2dsphere'));
    assert.ok(deliveryIndexes.some((idx) => idx.key?.pickupLocation === '2dsphere'));
  });

  it('validates donation status transitions and expiry check', () => {
    assert.equal(
      isValidTransition(
        VALID_DONATION_TRANSITIONS,
        DONATION_STATUSES.AVAILABLE,
        DONATION_STATUSES.REQUESTED
      ),
      true
    );
    assert.equal(
      isValidTransition(
        VALID_DONATION_TRANSITIONS,
        DONATION_STATUSES.DELIVERED,
        DONATION_STATUSES.AVAILABLE
      ),
      false
    );
    assert.equal(
      isValidTransition(
        VALID_DONATION_TRANSITIONS,
        DONATION_STATUSES.EXPIRED,
        DONATION_STATUSES.REQUESTED
      ),
      false
    );

    const pastDate = new Date(Date.now() - 60_000);
    const futureDate = new Date(Date.now() + 60_000);
    assert.equal(isDonationExpired({ consumeBefore: pastDate }), true);
    assert.equal(isDonationExpired({ consumeBefore: futureDate }), false);
  });
});

describe('Phase 1: Authentication, Security & User Profiles', () => {
  let donorToken;
  let ngoToken;
  let donorId;

  it('blocks public self-registration as admin', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Fake Admin',
      email: 'fakeadmin@foodloop.local',
      password: 'Password123',
      role: ROLES.ADMIN,
      phone: '9876543210'
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('registers a donor, hashes password, and never returns passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Green Kitchen Hostel',
      email: 'donor1@foodloop.local',
      password: 'Password123',
      role: ROLES.DONOR,
      phone: '9876543210',
      address: {
        street: '14 MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001'
      },
      location: {
        type: 'Point',
        coordinates: [77.6066, 12.9756]
      },
      donorProfile: {
        organizationName: 'Green Kitchen Hostel Mess',
        donorType: 'hostel',
        operatingHours: '07:00 - 22:00'
      }
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);
    assert.equal(res.body.user.role, ROLES.DONOR);
    assert.equal(res.body.user.verificationStatus, VERIFICATION_STATUSES.PENDING);
    assert.equal(res.body.user.passwordHash, undefined);

    donorToken = res.body.token;
    donorId = res.body.user._id;

    const rawUser = await User.findById(donorId).select('+passwordHash');
    assert.ok(rawUser.passwordHash);
    assert.notEqual(rawUser.passwordHash, 'Password123');
    assert.ok(rawUser.passwordHash.startsWith('$2'));
  });

  it('prevents duplicate email registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate Donor',
      email: 'donor1@foodloop.local',
      password: 'Password123',
      role: ROLES.DONOR,
      phone: '9876543211'
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it('logs in registered donor and rejects wrong password', async () => {
    const badRes = await request(app).post('/api/auth/login').send({
      email: 'donor1@foodloop.local',
      password: 'WrongPassword123'
    });
    assert.equal(badRes.status, 401);

    const goodRes = await request(app).post('/api/auth/login').send({
      email: 'donor1@foodloop.local',
      password: 'Password123'
    });
    assert.equal(goodRes.status, 200);
    assert.ok(goodRes.body.token);
    assert.equal(goodRes.body.user.passwordHash, undefined);
  });

  it('registers an NGO and verifies protected routes and RBAC', async () => {
    const noAuthRes = await request(app).get('/api/auth/me');
    assert.equal(noAuthRes.status, 401);

    const regNgo = await request(app).post('/api/auth/register').send({
      name: 'Hope Meals Foundation',
      email: 'ngo1@foodloop.local',
      password: 'Password123',
      role: ROLES.NGO,
      phone: '9988776655',
      ngoProfile: {
        organizationName: 'Hope Meals Foundation',
        ngoType: 'ngo',
        capacityMealsPerDay: 250,
        preferredFoodTypes: ['veg', 'vegan'],
        serviceRadiusKm: 20
      }
    });
    assert.equal(regNgo.status, 201);
    ngoToken = regNgo.body.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ngoToken}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.email, 'ngo1@foodloop.local');

    const volunteerRes = await request(app).post('/api/auth/register').send({
      name: 'Arjun Volunteer',
      email: 'vol1@foodloop.local',
      password: 'Password123',
      role: ROLES.VOLUNTEER,
      phone: '9123456789'
    });
    assert.equal(volunteerRes.status, 201);
    assert.equal(volunteerRes.body.user.verificationStatus, VERIFICATION_STATUSES.VERIFIED);

    const forbiddenOrgUpdate = await request(app)
      .patch('/api/users/organization')
      .set('Authorization', `Bearer ${volunteerRes.body.token}`)
      .send({ organizationName: 'Should Fail' });
    assert.equal(forbiddenOrgUpdate.status, 403);
  });

  it('updates donor profile safely without allowing role or verification escalation', async () => {
    const res = await request(app)
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        phone: '9876500000',
        role: ROLES.ADMIN,
        verificationStatus: VERIFICATION_STATUSES.VERIFIED,
        donorProfile: {
          operatingHours: '08:00 - 21:00'
        }
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.phone, '9876500000');
    assert.equal(res.body.user.role, ROLES.DONOR);
    assert.equal(res.body.user.verificationStatus, VERIFICATION_STATUSES.PENDING);
    assert.equal(res.body.user.donorProfile.operatingHours, '08:00 - 21:00');
  });

  it('changes password and verifies login with new password', async () => {
    const changeRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({
        currentPassword: 'Password123',
        newPassword: 'NewPassword456'
      });
    assert.equal(changeRes.status, 200);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'donor1@foodloop.local',
      password: 'NewPassword456'
    });
    assert.equal(loginRes.status, 200);
  });

  it('returns public user profile without leaking private contact fields', async () => {
    const res = await request(app).get(`/api/users/${donorId}/public`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.email, undefined);
    assert.equal(res.body.user.phone, undefined);
    assert.equal(res.body.user.passwordHash, undefined);
    assert.equal(res.body.user.donorProfile.organizationName, 'Green Kitchen Hostel Mess');
  });
});
