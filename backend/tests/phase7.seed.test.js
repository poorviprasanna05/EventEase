import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Club } from '../src/models/Club.js';
import { Event } from '../src/models/Event.js';
import { Notification } from '../src/models/Notification.js';
import { Registration } from '../src/models/Registration.js';
import { StudentRecord } from '../src/models/StudentRecord.js';
import { User } from '../src/models/User.js';
import { Venue } from '../src/models/Venue.js';
import { resetDemoData, seedDemoData } from '../src/scripts/seedData.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './setup.js';

describe('Phase 7: Isolated Demo Seed Script Safety & Idempotency', () => {
  beforeAll(async () => {
    await startTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  it('requires DEMO_ACCOUNT_PASSWORD rather than hardcoding credentials', async () => {
    delete process.env.DEMO_ACCOUNT_PASSWORD;
    await expect(seedDemoData()).rejects.toThrow(/DEMO_ACCOUNT_PASSWORD is required/i);
  });

  it('seeds realistic demo data idempotently and resets only tagged demo records without touching real data', async () => {
    // Real user-created records before running demo seed
    const realVenue = await Venue.create({
      name: 'Real Campus Hall',
      building: 'Heritage Block',
      capacity: 400,
    });
    const realStudent = await StudentRecord.create({
      usn: '1MS23REAL01',
      fullName: 'Real Student',
      department: 'CSE',
      semester: 6,
    });

    const firstRun = await seedDemoData({ demoPassword: 'DemoTestPass@2026!' });
    expect(firstRun.studentRecordsCreated).toBe(6);
    expect(firstRun.venuesCreated).toBe(3);
    expect(firstRun.clubsCreated).toBe(4);
    expect(firstRun.eventsCreated).toBe(6);
    expect(firstRun.registrationsCreated).toBe(8);

    expect(await Venue.countDocuments()).toBe(4); // 1 real + 3 demo
    expect(await Club.countDocuments()).toBe(4);
    expect(await Event.countDocuments()).toBe(6);
    expect(await Registration.countDocuments()).toBe(8);
    expect(await Notification.countDocuments()).toBe(8);

    // Second run must be completely idempotent
    const secondRun = await seedDemoData({ demoPassword: 'DemoTestPass@2026!' });
    expect(secondRun.studentRecordsCreated).toBe(0);
    expect(secondRun.usersCreated).toBe(0);
    expect(secondRun.venuesCreated).toBe(0);
    expect(secondRun.clubsCreated).toBe(0);
    expect(secondRun.eventsCreated).toBe(0);
    expect(secondRun.registrationsCreated).toBe(0);

    // Resetting demo data leaves real records intact
    await resetDemoData();
    expect(await Venue.findById(realVenue._id)).not.toBeNull();
    expect(await StudentRecord.findById(realStudent._id)).not.toBeNull();
    expect(await User.countDocuments()).toBe(0);
    expect(await Event.countDocuments()).toBe(0);
  });
});
