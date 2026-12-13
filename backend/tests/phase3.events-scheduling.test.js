import fs from 'fs/promises';
import path from 'path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { POSTERS_DIR } from '../src/config/upload.js';
import { CLUB_STATUS, EVENT_STATUS, ROLES } from '../src/constants/roles.js';
import { Event } from '../src/models/Event.js';
import { StudentRecord } from '../src/models/StudentRecord.js';
import { bootstrapMainAdmin } from '../src/scripts/createMainAdmin.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './setup.js';

// Minimal valid 1x1 PNG binary (genuine PNG magic header + IHDR + IDAT + IEND)
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489' +
    '0000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function cleanupTestPosters() {
  try {
    const entries = await fs.readdir(POSTERS_DIR);
    await Promise.all(
      entries
        .filter((name) => name !== '.gitkeep')
        .map((name) => fs.unlink(path.join(POSTERS_DIR, name)))
    );
  } catch {
    // Ignore if directory does not exist yet
  }
}

describe('Phase 3: Event Management, Smart Venue Scheduling, Concurrency & Poster Upload', () => {
  const app = createApp();

  async function seedEnvironment() {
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

    // Create 2 venues
    const v1Res = await request(app)
      .post('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Main Auditorium', building: 'Block A', capacity: 300 });
    const v2Res = await request(app)
      .post('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Seminar Hall B', building: 'Block B', capacity: 120 });

    // Register & approve 2 clubs
    const c1Reg = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Coord A',
      email: 'coorda@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'Coding Club',
      department: 'CSE',
      description: 'Competitive programming and software engineering club.',
      facultyCoordinatorName: 'Dr. Nair',
      facultyCoordinatorEmail: 'nair@college.edu',
    });
    const c2Reg = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Coord B',
      email: 'coordb@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'Robotics Club',
      department: 'ECE',
      description: 'Embedded systems and autonomous robotics club.',
      facultyCoordinatorName: 'Dr. Rao',
      facultyCoordinatorEmail: 'rao@college.edu',
    });

    const club1Id = c1Reg.body.data.club._id;
    const club2Id = c2Reg.body.data.club._id;

    await request(app)
      .patch(`/api/v1/admin/clubs/${club1Id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: CLUB_STATUS.APPROVED });
    await request(app)
      .patch(`/api/v1/admin/clubs/${club2Id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: CLUB_STATUS.APPROVED });

    const c1Login = await request(app).post('/api/v1/auth/login').send({
      email: 'coorda@college.edu',
      password: 'ClubCoord@2026!',
    });
    const c2Login = await request(app).post('/api/v1/auth/login').send({
      email: 'coordb@college.edu',
      password: 'ClubCoord@2026!',
    });

    // Register 1 student and 1 Principal
    await StudentRecord.create({
      usn: '1MS23CS001',
      fullName: 'Aarav Student',
      department: 'CSE',
      semester: 5,
    });
    const sReg = await request(app).post('/api/v1/auth/student/register').send({
      usn: '1MS23CS001',
      email: 'aarav@college.edu',
      password: 'Student@2026!',
    });

    await request(app)
      .post('/api/v1/admin/users/management')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Principal User',
        email: 'principal@college.edu',
        password: 'Principal@2026!',
        role: ROLES.PRINCIPAL,
      });
    const pLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'principal@college.edu',
      password: 'Principal@2026!',
    });

    return {
      adminToken,
      club1Token: c1Login.body.data.token,
      club2Token: c2Login.body.data.token,
      studentToken: sReg.body.data.token,
      principalToken: pLogin.body.data.token,
      venue1: v1Res.body.data,
      venue2: v2Res.body.data,
      club1Id,
      club2Id,
    };
  }

  beforeAll(async () => {
    await startTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    await cleanupTestPosters();
  });

  afterEach(async () => {
    await cleanupTestPosters();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  it('allows simultaneous events at different venues and enforces Asia/Kolkata timestamps & capacity', async () => {
    const { club1Token, club2Token, venue1, venue2 } = await seedEnvironment();

    const ev1 = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Algorithms Bootcamp',
        description: 'Deep dive into graph algorithms and dynamic programming.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-20T10:00',
        endTime: '2026-12-20T12:00',
        registrationDeadline: '2026-12-20T09:30',
        capacity: 150,
      });
    expect(ev1.status).toBe(201);
    expect(ev1.body.data.status).toBe(EVENT_STATUS.CONFIRMED);
    expect(ev1.body.data.startTimeIST).toContain('10:00 AM IST');

    // Different venue at the exact same time MUST succeed
    const ev2 = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Drone Assembly Lab',
        description: 'Hands-on quadcopter wiring and flight controller calibration.',
        category: 'Workshop',
        venueId: venue2._id,
        startTime: '2026-12-20T10:00',
        endTime: '2026-12-20T12:00',
        capacity: 80,
      });
    expect(ev2.status).toBe(201);

    // Exceeding venue capacity must fail
    const overCapacity = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Too Large Event',
        description: 'Capacity exceeds seminar hall limit.',
        category: 'Seminar',
        venueId: venue2._id,
        startTime: '2026-12-20T15:00',
        endTime: '2026-12-20T16:00',
        capacity: 200,
      });
    expect(overCapacity.status).toBe(400);
    expect(overCapacity.body.code).toBe('CAPACITY_EXCEEDS_VENUE');

    // End time <= start time must fail
    const badRange = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Invalid Time Event',
        description: 'End before start.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-21T12:00',
        endTime: '2026-12-21T10:00',
        capacity: 50,
      });
    expect(badRange.status).toBe(400);
  });

  it('enforces the 15-minute same-venue buffer on both sides, suggests earliest slot, and blocks bypass via editing', async () => {
    const { club1Token, club2Token, venue1 } = await seedEnvironment();

    // Book 10:00 - 12:00 and 14:00 - 16:00 at venue1
    const morning = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Morning Session',
        description: 'Morning technical session in Main Auditorium.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-22T10:00',
        endTime: '2026-12-22T12:00',
        capacity: 100,
      });
    expect(morning.status).toBe(201);

    const afternoon = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Afternoon Session',
        description: 'Afternoon robotics session in Main Auditorium.',
        category: 'Workshop',
        venueId: venue1._id,
        startTime: '2026-12-22T14:00',
        endTime: '2026-12-22T16:00',
        capacity: 100,
      });
    expect(afternoon.status).toBe(201);

    // 12:00 - 13:00 violates 15-min buffer after Morning Session; suggests 12:15 - 13:15
    const bufferViolationAfter = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Immediate Next Session',
        description: 'Tries to start immediately at 12:00 without 15-min prep gap.',
        category: 'Seminar',
        venueId: venue1._id,
        startTime: '2026-12-22T12:00',
        endTime: '2026-12-22T13:00',
        capacity: 50,
      });
    expect(bufferViolationAfter.status).toBe(409);
    expect(bufferViolationAfter.body.code).toBe('VENUE_BUFFER_VIOLATION');
    expect(bufferViolationAfter.body.details.suggestedSlot.startTimeIST).toContain('12:15 PM IST');

    // 12:15 - 13:50 violates 15-min buffer BEFORE Afternoon Session (14:00); suggests 16:15!
    const bufferViolationBefore = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Tight Midday Session',
        description: 'Ends too close to the 14:00 event.',
        category: 'Seminar',
        venueId: venue1._id,
        startTime: '2026-12-22T12:15',
        endTime: '2026-12-22T13:50',
        capacity: 50,
      });
    expect(bufferViolationBefore.status).toBe(409);
    expect(bufferViolationBefore.body.code).toBe('VENUE_BUFFER_VIOLATION');
    expect(bufferViolationBefore.body.details.suggestedSlot.startTimeIST).toContain('04:15 PM IST');

    // Exactly 12:15 - 13:45 fits cleanly between 12:00 (+15m) and 14:00 (-15m)
    const midday = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Midday Lightning Talks',
        description: 'Cleanly spaced between morning and afternoon events.',
        category: 'Seminar',
        venueId: venue1._id,
        startTime: '2026-12-22T12:15',
        endTime: '2026-12-22T13:45',
        capacity: 60,
      });
    expect(midday.status).toBe(201);

    // Editing own event safely (without self-conflict) succeeds
    const validEdit = await request(app)
      .patch(`/api/v1/events/${midday.body.data._id}`)
      .set('Authorization', `Bearer ${club2Token}`)
      .send({ title: 'Midday Lightning Talks (Updated)', capacity: 70 });
    expect(validEdit.status).toBe(200);
    expect(validEdit.body.data.title).toBe('Midday Lightning Talks (Updated)');

    // Editing to bypass buffer (extending endTime to 13:55) fails
    const bypassAttempt = await request(app)
      .patch(`/api/v1/events/${midday.body.data._id}`)
      .set('Authorization', `Bearer ${club2Token}`)
      .send({ endTime: '2026-12-22T13:55' });
    expect(bypassAttempt.status).toBe(409);
  });

  it('enforces college-wide exclusive events across all venues and releases availability upon cancellation', async () => {
    const { adminToken, club1Token, club2Token, club1Id, venue1, venue2 } = await seedEnvironment();

    // Admin schedules a college-wide exclusive event at venue1 (10:00 - 12:00)
    const exclusiveRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Annual Convocation Address',
        description: 'Mandatory college-wide convocation ceremony.',
        category: 'Official',
        clubId: club1Id,
        venueId: venue1._id,
        startTime: '2026-12-25T10:00',
        endTime: '2026-12-25T12:00',
        capacity: 300,
        isCollegeWideExclusive: true,
      });
    expect(exclusiveRes.status).toBe(201);
    const exclusiveId = exclusiveRes.body.data._id;

    // Booking at venue2 during 10:30 - 11:30 must be blocked with earliest suggestion 12:00 PM IST
    const blockedOtherVenue = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Parallel Workshop',
        description: 'Blocked by college-wide exclusive event.',
        category: 'Workshop',
        venueId: venue2._id,
        startTime: '2026-12-25T10:30',
        endTime: '2026-12-25T11:30',
        capacity: 50,
      });
    expect(blockedOtherVenue.status).toBe(409);
    expect(blockedOtherVenue.body.code).toBe('COLLEGE_WIDE_EXCLUSIVE_CONFLICT');
    expect(blockedOtherVenue.body.details.suggestedSlot.startTimeIST).toContain('12:00 PM IST');

    // Check-availability preview also reports unavailable
    const previewRes = await request(app)
      .get('/api/v1/events/check-availability')
      .set('Authorization', `Bearer ${club1Token}`)
      .query({
        venueId: venue2._id,
        startTime: '2026-12-25T10:30',
        endTime: '2026-12-25T11:30',
      });
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.available).toBe(false);

    // Cancel exclusive event -> slot at venue2 AND venue1 immediately opens up
    const cancelRes = await request(app)
      .patch(`/api/v1/events/${exclusiveId}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Rescheduled to next semester.' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe(EVENT_STATUS.CANCELLED);

    const nowAvailable = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Freed Slot Workshop',
        description: 'Succeeds after exclusive event cancellation.',
        category: 'Workshop',
        venueId: venue2._id,
        startTime: '2026-12-25T10:30',
        endTime: '2026-12-25T11:30',
        capacity: 50,
      });
    expect(nowAvailable.status).toBe(201);
  });

  it('enforces authorization (read-only students/management, no cross-club edits) and safe Multer 2.x poster upload', async () => {
    const { club1Token, club2Token, club1Id, studentToken, principalToken, venue1 } =
      await seedEnvironment();

    // Valid PNG poster upload via multipart/form-data
    const uploadRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .field('title', 'UI/UX Design Sprint')
      .field('description', 'Hands-on product design sprint with live prototyping.')
      .field('category', 'Design')
      .field('venueId', venue1._id)
      .field('startTime', '2026-12-28T10:00')
      .field('endTime', '2026-12-28T12:00')
      .field('capacity', '100')
      .attach('poster', VALID_PNG_BUFFER, {
        filename: 'poster.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.posterUrl).toMatch(/^\/uploads\/posters\/[0-9a-f-]+\.png$/);
    const eventId = uploadRes.body.data._id;

    // Uploaded poster is publicly retrievable via /uploads/posters/...
    const imgFetch = await request(app).get(uploadRes.body.data.posterUrl);
    expect(imgFetch.status).toBe(200);

    // Fake PNG containing executable bytes must be rejected and NOT saved on disk
    const fakeExecutable = Buffer.from('MZ\x90\x00This is an executable disguised as png');
    const badFileRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .field('title', 'Malicious Upload Attempt')
      .field('description', 'Should fail magic-byte image inspection.')
      .field('category', 'Technical')
      .field('venueId', venue1._id)
      .field('startTime', '2026-12-28T14:00')
      .field('endTime', '2026-12-28T15:00')
      .field('capacity', '50')
      .attach('poster', fakeExecutable, {
        filename: 'malware.png',
        contentType: 'image/png',
      });
    expect(badFileRes.status).toBe(400);
    expect(badFileRes.body.code).toBe('INVALID_POSTER_CONTENT');

    // Disallowed MIME type (e.g. text/javascript) rejected by Multer fileFilter
    const jsUploadRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .field('title', 'Script Upload Attempt')
      .field('description', 'Should fail MIME filter.')
      .field('category', 'Technical')
      .field('venueId', venue1._id)
      .field('startTime', '2026-12-28T14:00')
      .field('endTime', '2026-12-28T15:00')
      .field('capacity', '50')
      .attach('poster', Buffer.from('console.log(1)'), {
        filename: 'evil.js',
        contentType: 'application/javascript',
      });
    expect(jsUploadRes.status).toBe(400);

    // Cross-club access blocked for Club 2 coordinator
    const crossClubCreate = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Impersonated Event',
        description: 'Trying to create under another club ID.',
        category: 'Technical',
        clubId: club1Id,
        venueId: venue1._id,
        startTime: '2026-12-29T10:00',
        endTime: '2026-12-29T12:00',
        capacity: 50,
      });
    expect(crossClubCreate.status).toBe(403);

    const crossClubEdit = await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${club2Token}`)
      .send({ title: 'Hijacked Event' });
    expect(crossClubEdit.status).toBe(403);

    const crossClubCancel = await request(app)
      .patch(`/api/v1/events/${eventId}/cancel`)
      .set('Authorization', `Bearer ${club2Token}`)
      .send({ reason: 'Unauthorized cancellation' });
    expect(crossClubCancel.status).toBe(403);

    // Student & Management users have read-only access
    const studentList = await request(app)
      .get('/api/v1/events')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentList.status).toBe(200);
    expect(studentList.body.data).toHaveLength(1);

    const studentCreate = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        title: 'Student Event',
        description: 'Students cannot create events.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-29T10:00',
        endTime: '2026-12-29T12:00',
        capacity: 50,
      });
    expect(studentCreate.status).toBe(403);

    const principalCreate = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${principalToken}`)
      .send({
        title: 'Principal Event',
        description: 'Management roles are strictly read-only.',
        category: 'Official',
        venueId: venue1._id,
        startTime: '2026-12-29T10:00',
        endTime: '2026-12-29T12:00',
        capacity: 50,
      });
    expect(principalCreate.status).toBe(403);
  });

  it('prevents concurrent conflicting bookings using BookingLock + MongoDB transactions while rolling back poster files on failure', async () => {
    const { club1Token, club2Token, venue1, venue2 } = await seedEnvironment();

    // 5 parallel conflicting requests for the exact same slot at venue1
    const parallelSameVenue = Array.from({ length: 5 }, (_, idx) =>
      request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${idx % 2 === 0 ? club1Token : club2Token}`)
        .field('title', `Parallel Booking ${idx + 1}`)
        .field('description', 'Testing strict transaction serialization on conflicting slot.')
        .field('category', 'Technical')
        .field('venueId', venue1._id)
        .field('startTime', '2026-12-30T10:00')
        .field('endTime', '2026-12-30T12:00')
        .field('capacity', '50')
        .attach('poster', VALID_PNG_BUFFER, {
          filename: `poster-${idx}.png`,
          contentType: 'image/png',
        })
    );

    const results = await Promise.all(parallelSameVenue);
    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(4);
    expect(await Event.countDocuments({ venueId: venue1._id })).toBe(1);

    // Rolled-back 4 requests must have cleaned up their uploaded poster files (only 1 poster + .gitkeep remains)
    const filesInPostersDir = (await fs.readdir(POSTERS_DIR)).filter((f) => f !== '.gitkeep');
    expect(filesInPostersDir).toHaveLength(1);

    // Parallel requests for DIFFERENT venues at the same time must both succeed
    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${club1Token}`)
        .send({
          title: 'Concurrent Venue A',
          description: 'Runs simultaneously in Venue 1.',
          category: 'Technical',
          venueId: venue1._id,
          startTime: '2026-12-31T10:00',
          endTime: '2026-12-31T12:00',
          capacity: 100,
        }),
      request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${club2Token}`)
        .send({
          title: 'Concurrent Venue B',
          description: 'Runs simultaneously in Venue 2.',
          category: 'Workshop',
          venueId: venue2._id,
          startTime: '2026-12-31T10:00',
          endTime: '2026-12-31T12:00',
          capacity: 60,
        }),
    ]);

    expect(resA.status).toBe(201);
    expect(resB.status).toBe(201);
  });
});
