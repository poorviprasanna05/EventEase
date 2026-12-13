import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { ROLES } from '../src/constants/roles.js';
import {
  formatCollegeDateTime,
  intervalsOverlap,
  parseCollegeDateTime,
  venueIntervalsConflict,
} from '../src/utils/timezone.js';
import { runInTransaction } from '../src/utils/transaction.js';
import { User } from '../src/models/User.js';
import { StudentRecord } from '../src/models/StudentRecord.js';
import { Venue } from '../src/models/Venue.js';
import { Club } from '../src/models/Club.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { bootstrapMainAdmin } from '../src/scripts/createMainAdmin.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './setup.js';

describe('Phase 1: Backend Foundation, Models, Timezone, Transactions & Admin Bootstrap', () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  it('responds on GET /api/v1/health with security headers', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('EventEase API');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('parses Asia/Kolkata timestamps into UTC Date objects and checks overlap & 15-min venue buffer accurately', () => {
    const start1 = parseCollegeDateTime('2026-12-10T10:00');
    const end1 = parseCollegeDateTime('2026-12-10T12:00');
    const start2 = parseCollegeDateTime('2026-12-10T12:00');
    const end2 = parseCollegeDateTime('2026-12-10T14:00');
    const start3WithBuffer = parseCollegeDateTime('2026-12-10T12:15');
    const end3WithBuffer = parseCollegeDateTime('2026-12-10T14:00');

    expect(start1.toISOString()).toBe('2026-12-10T04:30:00.000Z');
    expect(formatCollegeDateTime(start1).display).toContain('10 Dec 2026, 10:00 AM IST');

    // Adjacent events [10:00, 12:00) and [12:00, 14:00) do NOT overlap
    expect(intervalsOverlap(start1, end1, start2, end2)).toBe(false);

    // Same-venue 15-min buffer rejects 12:00 start after 12:00 end, allows 12:15 start
    expect(venueIntervalsConflict(start1, end1, start2, end2, 15)).toBe(true);
    expect(venueIntervalsConflict(start1, end1, start3WithBuffer, end3WithBuffer, 15)).toBe(false);
  });

  it('enforces schema validation, hides passwordHash, and enforces unique compound Registration index', async () => {
    await expect(
      StudentRecord.create({
        usn: '1MS23CS001',
        fullName: 'Aarav Sharma',
        department: 'CSE',
        semester: 5,
      })
    ).resolves.toBeTruthy();

    await expect(
      StudentRecord.create({
        usn: '1ms23cs001',
        fullName: 'Duplicate USN',
        department: 'CSE',
        semester: 5,
      })
    ).rejects.toThrow();

    const adminUser = await User.create({
      name: 'Club Coord',
      email: 'coord@college.edu',
      passwordHash: await bcrypt.hash('StrongPass@123', 10),
      role: ROLES.CLUB_ADMIN,
    });

    const fetchedUser = await User.findById(adminUser._id);
    expect(fetchedUser.passwordHash).toBeUndefined();
    expect(fetchedUser.toJSON().passwordHash).toBeUndefined();

    const club = await Club.create({
      name: 'Robotics Club',
      department: 'ECE',
      description: 'College robotics club',
      facultyCoordinatorName: 'Dr. Rao',
      facultyCoordinatorEmail: 'rao@college.edu',
      adminUserId: adminUser._id,
    });

    const venue = await Venue.create({
      name: 'Main Auditorium',
      building: 'Academic Block A',
      capacity: 250,
    });

    const start = parseCollegeDateTime('2026-12-15T10:00');
    const end = parseCollegeDateTime('2026-12-15T12:00');

    // endTime <= startTime must fail
    await expect(
      Event.create({
        title: 'Invalid Time Event',
        description: 'Should fail validation',
        category: 'Technical',
        department: 'ECE',
        clubId: club._id,
        venueId: venue._id,
        createdBy: adminUser._id,
        facultyCoordinatorName: 'Dr. Rao',
        startTime: end,
        endTime: start,
        capacity: 50,
      })
    ).rejects.toThrow();

    const validEvent = await Event.create({
      title: 'RoboHack 2026',
      description: 'Annual robotics hackathon',
      category: 'Technical',
      department: 'ECE',
      clubId: club._id,
      venueId: venue._id,
      createdBy: adminUser._id,
      facultyCoordinatorName: 'Dr. Rao',
      startTime: start,
      endTime: end,
      capacity: 100,
    });

    const studentId = new mongoose.Types.ObjectId();
    await Registration.create({ eventId: validEvent._id, studentId });

    // Compound unique index prevents duplicate (studentId, eventId)
    await expect(
      Registration.create({ eventId: validEvent._id, studentId })
    ).rejects.toThrow();
  });

  it('commits and rolls back multi-document MongoDB ACID transactions properly', async () => {
    await expect(
      runInTransaction(async (session) => {
        await Venue.create(
          [{ name: 'Rollback Hall', building: 'Block B', capacity: 80 }],
          { session }
        );
        throw new Error('Force rollback');
      })
    ).rejects.toThrow('Force rollback');

    const rolledBack = await Venue.findOne({ name: 'Rollback Hall' });
    expect(rolledBack).toBeNull();

    await runInTransaction(async (session) => {
      await Venue.create(
        [{ name: 'Committed Seminar Hall', building: 'Block C', capacity: 120 }],
        { session }
      );
    });

    const committed = await Venue.findOne({ name: 'Committed Seminar Hall' });
    expect(committed).not.toBeNull();
  });

  it('creates initial Main Admin securely once via CLI bootstrap and blocks duplicates', async () => {
    const first = await bootstrapMainAdmin({
      name: 'Chief Admin',
      email: 'mainadmin@college.edu',
      password: 'AdminSecret@2026!',
    });

    expect(first.created).toBe(true);
    expect(first.admin.role).toBe(ROLES.MAIN_ADMIN);

    const stored = await User.findById(first.admin._id).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('AdminSecret@2026!');
    expect(await bcrypt.compare('AdminSecret@2026!', stored.passwordHash)).toBe(true);

    const second = await bootstrapMainAdmin({
      name: 'Second Admin',
      email: 'second@college.edu',
      password: 'AnotherSecret@2026!',
    });
    expect(second.created).toBe(false);
    expect(await User.countDocuments({ role: ROLES.MAIN_ADMIN })).toBe(1);
  });
});
