import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { CLUB_STATUS } from '../src/constants/roles.js';
import { Venue } from '../src/models/Venue.js';
import { bootstrapMainAdmin } from '../src/scripts/createMainAdmin.js';
import { COLLEGE_VENUES, seedCollegeVenues } from '../src/scripts/seedCollegeVenues.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './setup.js';

describe('College Venues Configuration, Category Management & Active Filtering', () => {
  const app = createApp();

  async function loginAdminAndCoord() {
    await bootstrapMainAdmin({
      name: 'Chief Admin',
      email: 'mainadmin@college.edu',
      password: 'AdminSecret@2026!',
    });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'mainadmin@college.edu',
      password: 'AdminSecret@2026!',
    });
    const adminToken = adminLogin.body.data.token;

    const clubReg = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Coord User',
      email: 'coord@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'Tech Club',
      department: 'ISE',
      description: 'Campus technology & engineering club.',
      facultyCoordinatorName: 'Dr. Rao',
      facultyCoordinatorEmail: 'rao@college.edu',
    });
    await request(app)
      .patch(`/api/v1/admin/clubs/${clubReg.body.data.club._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: CLUB_STATUS.APPROVED });

    const coordLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'coord@college.edu',
      password: 'ClubCoord@2026!',
    });

    return { adminToken, coordToken: coordLogin.body.data.token };
  }

  beforeAll(async () => {
    await startTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  it('seeds all 11 required college venues idempotently with proper categories and prevents duplicates', async () => {
    const first = await seedCollegeVenues();
    expect(first.totalConfigured).toBe(11);
    expect(first.createdCount).toBe(11);
    expect(first.existingCount).toBe(0);

    // Re-running seed creates zero duplicates
    const second = await seedCollegeVenues();
    expect(second.createdCount).toBe(0);
    expect(second.existingCount).toBe(11);
    expect(await Venue.countDocuments()).toBe(11);

    const { adminToken } = await loginAdminAndCoord();
    const listRes = await request(app)
      .get('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(11);

    for (const expected of COLLEGE_VENUES) {
      const match = listRes.body.data.find((v) => v.name === expected.name);
      expect(match).toBeDefined();
      expect(match.category).toBe(expected.category);
      expect(match.isActive).toBe(true);
    }

    // Main Admin cannot create duplicate venue
    const dupRes = await request(app)
      .post('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'tap seminar hall',
        category: 'Seminar Hall',
        building: 'TAP Block',
        capacity: 200,
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('VENUE_EXISTS');
  });

  it('excludes inactive venues from activeOnly dropdown queries and allows booking using selected venue ID', async () => {
    await seedCollegeVenues();
    const { adminToken, coordToken } = await loginAdminAndCoord();

    const m201 = await Venue.findOne({ name: 'M201' });
    const tapHall = await Venue.findOne({ name: 'TAP Seminar Hall' });

    // Deactivate M201
    const deactivateRes = await request(app)
      .patch(`/api/v1/venues/${m201._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.data.isActive).toBe(false);

    // Main Admin still sees all 11
    const allRes = await request(app)
      .get('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allRes.body.data).toHaveLength(11);

    // Active-only query returns 10 and excludes M201
    const activeRes = await request(app)
      .get('/api/v1/venues')
      .query({ activeOnly: 'true' })
      .set('Authorization', `Bearer ${coordToken}`);
    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data).toHaveLength(10);
    expect(activeRes.body.data.some((v) => v.name === 'M201')).toBe(false);

    // Booking with active TAP Seminar Hall ID succeeds
    const bookRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${coordToken}`)
      .send({
        title: 'ISE Annual Tech Talk',
        description: 'Keynote session in TAP Seminar Hall.',
        category: 'Seminar',
        venueId: tapHall._id.toString(),
        startTime: '2026-12-20T10:00',
        endTime: '2026-12-20T12:00',
        capacity: 150,
      });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.venueId._id).toBe(tapHall._id.toString());

    // Booking with inactive M201 ID is rejected
    const inactiveBook = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${coordToken}`)
      .send({
        title: 'Blocked Classroom Event',
        description: 'Should be rejected for inactive venue.',
        category: 'Seminar',
        venueId: m201._id.toString(),
        startTime: '2026-12-20T14:00',
        endTime: '2026-12-20T16:00',
        capacity: 40,
      });
    expect(inactiveBook.status).toBe(409);
    expect(inactiveBook.body.code).toBe('VENUE_INACTIVE');
  });
});
