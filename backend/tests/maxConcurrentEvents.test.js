import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { CLUB_STATUS } from '../src/constants/roles.js';
import { Event } from '../src/models/Event.js';
import { bootstrapMainAdmin } from '../src/scripts/createMainAdmin.js';
import { checkSchedulingAvailability, MAX_CONCURRENT_MESSAGE, NO_SUITABLE_SLOT_MESSAGE } from '../src/services/scheduling.service.js';
import { parseCollegeDateTime } from '../src/utils/timezone.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './setup.js';

describe('College-Wide Maximum 2 Simultaneous Events Rule & Smart Scheduling', () => {
  const app = createApp();

  async function seedThreeVenuesAndClubs() {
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

    const venueNames = ['Auditorium', 'Seminar Hall', 'Classroom 101'];
    const venues = [];
    for (const name of venueNames) {
      const res = await request(app)
        .post('/api/v1/venues')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name, building: 'Main Block', capacity: 200 });
      venues.push(res.body.data);
    }

    const clubs = [];
    const tokens = [];
    for (let i = 1; i <= 3; i += 1) {
      const reg = await request(app).post('/api/v1/auth/club/register').send({
        coordinatorName: `Coord ${i}`,
        email: `coord${i}@college.edu`,
        password: `ClubCoord@202${i}!`,
        clubName: `Club ${i}`,
        department: 'CSE',
        description: `Student technical club number ${i}.`,
        facultyCoordinatorName: `Dr. Faculty ${i}`,
        facultyCoordinatorEmail: `faculty${i}@college.edu`,
      });
      clubs.push(reg.body.data.club);

      await request(app)
        .patch(`/api/v1/admin/clubs/${reg.body.data.club._id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: CLUB_STATUS.APPROVED });

      const login = await request(app).post('/api/v1/auth/login').send({
        email: `coord${i}@college.edu`,
        password: `ClubCoord@202${i}!`,
      });
      tokens.push(login.body.data.token);
    }

    return { adminToken, venues, clubs, tokens };
  }

  function postEvent(token, venueId, startTime, endTime, extra = {}) {
    return request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: extra.title || `Event at ${startTime}`,
        description: 'Comprehensive scheduling rule verification event.',
        category: 'Technical',
        venueId,
        startTime,
        endTime,
        capacity: 50,
        ...extra,
      });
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

  it('allows 1st and 2nd overlapping events across different venues, rejects 3rd in 3rd venue, and allows boundary-adjacent event', async () => {
    const { venues, tokens } = await seedThreeVenuesAndClubs();

    // 1. First event allowed (Auditorium 10:00-12:00)
    const evA = await postEvent(tokens[0], venues[0]._id, '2026-12-20T10:00', '2026-12-20T12:00', {
      title: 'Event A',
    });
    expect(evA.status).toBe(201);

    // 2. Second overlapping event in Seminar Hall allowed (10:00-12:00)
    const evB = await postEvent(tokens[1], venues[1]._id, '2026-12-20T10:00', '2026-12-20T12:00', {
      title: 'Event B',
    });
    expect(evB.status).toBe(201);

    // 3. Third overlapping event in Classroom 101 rejected with exact capacity message
    const evC = await postEvent(tokens[2], venues[2]._id, '2026-12-20T10:00', '2026-12-20T11:00', {
      title: 'Event C',
    });
    expect(evC.status).toBe(409);
    expect(evC.body.code).toBe('MAX_CONCURRENT_EVENTS_REACHED');
    expect(evC.body.message).toBe(MAX_CONCURRENT_MESSAGE);
    expect(evC.body.details.suggestedSlot.startTimeIST).toContain('12:00 PM IST');

    // 5. Event starting at exact end time (12:00-14:00) in Classroom 101 succeeds
    const evAdjacent = await postEvent(
      tokens[2],
      venues[2]._id,
      '2026-12-20T12:00',
      '2026-12-20T14:00',
      { title: 'Event Adjacent' }
    );
    expect(evAdjacent.status).toBe(201);
  });

  it('rejects 3rd event with staggered/partial/nested start-end times and handles midnight-crossing overlaps', async () => {
    const { venues, tokens } = await seedThreeVenuesAndClubs();

    // Staggered overlaps: Ev1 (09:00-12:00), Ev2 (10:30-14:00)
    const ev1 = await postEvent(tokens[0], venues[0]._id, '2026-12-21T09:00', '2026-12-21T12:00', {
      title: 'Staggered 1',
    });
    const ev2 = await postEvent(tokens[1], venues[1]._id, '2026-12-21T10:30', '2026-12-21T14:00', {
      title: 'Staggered 2',
    });
    expect(ev1.status).toBe(201);
    expect(ev2.status).toBe(201);

    // 4 & 13. Third event (09:30-11:00) starts at a different time, overlaps both during [10:30, 11:00) -> REJECTED
    const ev3 = await postEvent(tokens[2], venues[2]._id, '2026-12-21T09:30', '2026-12-21T11:00', {
      title: 'Staggered 3',
    });
    expect(ev3.status).toBe(409);
    expect(ev3.body.code).toBe('MAX_CONCURRENT_EVENTS_REACHED');
    // Suggested slot must jump past 12:00 PM (when Ev1 ends and concurrency drops to 1!)
    expect(ev3.body.details.suggestedSlot.startTimeIST).toContain('12:00 PM IST');

    // Booking the suggested slot (12:00-13:30) succeeds because only Ev2 is active then (total = 2 <= 2)
    const evSuggested = await postEvent(
      tokens[2],
      venues[2]._id,
      ev3.body.details.suggestedSlot.startTime,
      ev3.body.details.suggestedSlot.endTime,
      { title: 'Booked Suggested Slot' }
    );
    expect(evSuggested.status).toBe(201);

    // 8. Sequential non-overlapping events in wide window: 09:00-10:00 (v1), 10:00-11:00 (v2) -> wide 09:30-10:30 (v3) has peak 1 -> ALLOWED!
    const seq1 = await postEvent(tokens[0], venues[0]._id, '2026-12-22T09:00', '2026-12-22T10:00');
    const seq2 = await postEvent(tokens[1], venues[1]._id, '2026-12-22T10:00', '2026-12-22T11:00');
    expect(seq1.status).toBe(201);
    expect(seq2.status).toBe(201);

    const wideOverlap = await postEvent(
      tokens[2],
      venues[2]._id,
      '2026-12-22T09:30',
      '2026-12-22T10:30',
      { title: 'Wide Allowed Event' }
    );
    expect(wideOverlap.status).toBe(201);

    // Midnight-crossing events: 22:00 - 02:00 (next day) + 23:00 - 01:00 + 23:30 - 00:30
    const mid1 = await postEvent(tokens[0], venues[0]._id, '2026-12-23T22:00', '2026-12-24T02:00');
    const mid2 = await postEvent(tokens[1], venues[1]._id, '2026-12-23T23:00', '2026-12-24T01:00');
    expect(mid1.status).toBe(201);
    expect(mid2.status).toBe(201);

    const mid3 = await postEvent(tokens[2], venues[2]._id, '2026-12-23T23:30', '2026-12-24T00:30');
    expect(mid3.status).toBe(409);
    expect(mid3.body.code).toBe('MAX_CONCURRENT_EVENTS_REACHED');
  });

  it('preserves 15-min same-venue buffer, college-wide exclusive rules, cancelled event exclusion, and edit self-exclusion', async () => {
    const { adminToken, venues, clubs, tokens } = await seedThreeVenuesAndClubs();

    // 6 & 7. Same-venue 15-min buffer
    const morning = await postEvent(
      tokens[0],
      venues[0]._id,
      '2026-12-25T10:00',
      '2026-12-25T12:00',
      { title: 'Morning Event' }
    );
    expect(morning.status).toBe(201);

    const tooClose = await postEvent(
      tokens[1],
      venues[0]._id,
      '2026-12-25T12:05',
      '2026-12-25T13:05'
    );
    expect(tooClose.status).toBe(409);
    expect(tooClose.body.code).toBe('VENUE_BUFFER_VIOLATION');

    const exactBuffer = await postEvent(
      tokens[1],
      venues[0]._id,
      '2026-12-25T12:15',
      '2026-12-25T13:15',
      { title: 'Exact Buffer Event' }
    );
    expect(exactBuffer.status).toBe(201);

    // 11 & 12. Two simultaneous events (10:00-12:00): editing Event 2 does NOT double-count itself
    const parallel2 = await postEvent(
      tokens[1],
      venues[1]._id,
      '2026-12-25T10:00',
      '2026-12-25T12:00',
      { title: 'Parallel Two' }
    );
    expect(parallel2.status).toBe(201);

    const editSelf = await request(app)
      .patch(`/api/v1/events/${parallel2.body.data._id}`)
      .set('Authorization', `Bearer ${tokens[1]}`)
      .send({ title: 'Parallel Two Updated', capacity: 80 });
    expect(editSelf.status).toBe(200);

    // Cancelling Parallel Two opens up the 2nd global slot so Classroom 101 can book 10:00-12:00
    await request(app)
      .patch(`/api/v1/events/${parallel2.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${tokens[1]}`)
      .send({ reason: 'Slot freed for testing' });

    const nowOpen = await postEvent(
      tokens[2],
      venues[2]._id,
      '2026-12-25T10:00',
      '2026-12-25T12:00',
      { title: 'Fills Freed Slot' }
    );
    expect(nowOpen.status).toBe(201);

    // 9 & 10. College-wide exclusive rules
    const existingNormal = await postEvent(
      tokens[0],
      venues[0]._id,
      '2026-12-26T10:00',
      '2026-12-26T12:00'
    );
    expect(existingNormal.status).toBe(201);

    const newExclusiveOverlapping = await postEvent(
      tokens[1],
      venues[1]._id,
      '2026-12-26T11:00',
      '2026-12-26T13:00',
      { isCollegeWideExclusive: true }
    );
    expect(newExclusiveOverlapping.status).toBe(409);
    expect(newExclusiveOverlapping.body.code).toBe('COLLEGE_WIDE_EXCLUSIVE_CONFLICT');

    // Exclusive scheduled cleanly at 14:00-16:00 rejects overlapping normal event at another venue
    const exclusiveOk = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Convocation',
        description: 'Exclusive college-wide event.',
        category: 'Official',
        clubId: clubs[0]._id,
        venueId: venues[0]._id,
        startTime: '2026-12-26T14:00',
        endTime: '2026-12-26T16:00',
        capacity: 150,
        isCollegeWideExclusive: true,
      });
    expect(exclusiveOk.status).toBe(201);

    const blockedByExclusive = await postEvent(
      tokens[2],
      venues[2]._id,
      '2026-12-26T15:00',
      '2026-12-26T16:00'
    );
    expect(blockedByExclusive.status).toBe(409);
    expect(blockedByExclusive.body.code).toBe('COLLEGE_WIDE_EXCLUSIVE_CONFLICT');
  });

  it('prevents simultaneous parallel requests across 3+ venues from bypassing max-2 and validates alternative suggestions', async () => {
    const { venues, tokens } = await seedThreeVenuesAndClubs();

    // 14. 4 simultaneous parallel requests for 3 venues at the same 10:00-12:00 slot
    const parallelRequests = [
      postEvent(tokens[0], venues[0]._id, '2026-12-28T10:00', '2026-12-28T12:00', { title: 'Race 1' }),
      postEvent(tokens[1], venues[1]._id, '2026-12-28T10:00', '2026-12-28T12:00', { title: 'Race 2' }),
      postEvent(tokens[2], venues[2]._id, '2026-12-28T10:00', '2026-12-28T12:00', { title: 'Race 3' }),
      postEvent(tokens[0], venues[2]._id, '2026-12-28T10:30', '2026-12-28T11:30', { title: 'Race 4' }),
    ];

    const responses = await Promise.all(parallelRequests);
    const created = responses.filter((r) => r.status === 201);
    const rejected = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(2);
    expect(rejected).toHaveLength(2);
    expect(await Event.countDocuments()).toBe(2);

    // 15. Alternative suggestion must satisfy ALL rules (global max-2 + 15m same-venue buffer + exclusive)
    const d1 = await postEvent(tokens[0], venues[0]._id, '2026-12-29T10:00', '2026-12-29T12:00', {
      title: 'Morning Hall 1',
    });
    const d2 = await postEvent(tokens[1], venues[1]._id, '2026-12-29T10:00', '2026-12-29T12:00', {
      title: 'Morning Hall 2',
    });
    const d3 = await postEvent(tokens[2], venues[2]._id, '2026-12-29T12:00', '2026-12-29T13:00', {
      title: 'Noon Classroom',
    });
    const d4 = await postEvent(tokens[0], venues[0]._id, '2026-12-29T13:15', '2026-12-29T14:00', {
      title: 'Afternoon Exclusive',
      isCollegeWideExclusive: true,
    });
    expect([d1.status, d2.status, d3.status, d4.status]).toEqual([201, 201, 201, 201]);

    // Requesting venues[2] at 10:00-11:00 must skip:
    // - 10:00-12:00 (max 2 reached),
    // - 11:45-13:15 (15m buffer around Noon Classroom in venues[2]),
    // - 13:15-14:00 (exclusive event)!
    // So earliest valid slot for 60 min at venues[2] is 02:00 PM IST!
    const complexReject = await postEvent(
      tokens[1],
      venues[2]._id,
      '2026-12-29T10:00',
      '2026-12-29T11:00',
      { title: 'Complex Conflict' }
    );
    expect(complexReject.status).toBe(409);
    expect(complexReject.body.details.suggestedSlot.startTimeIST).toContain('02:00 PM IST');

    // Booking the suggested slot succeeds cleanly!
    const bookedSuggested = await postEvent(
      tokens[1],
      venues[2]._id,
      complexReject.body.details.suggestedSlot.startTime,
      complexReject.body.details.suggestedSlot.endTime,
      { title: 'Suggested Slot Booked' }
    );
    expect(bookedSuggested.status).toBe(201);

    // When no slot fits within search horizon, returns null + NO_SUITABLE_SLOT_MESSAGE
    const noSlotResult = await checkSchedulingAvailability({
      venueId: venues[2]._id,
      startTime: parseCollegeDateTime('2026-12-29T10:00'),
      endTime: parseCollegeDateTime('2026-12-29T12:00'),
      maxSearchDays: 0,
    });
    expect(noSlotResult.available).toBe(false);
    expect(noSlotResult.suggestedSlot).toBeNull();
    expect(noSlotResult.noSlotMessage).toBe(NO_SUITABLE_SLOT_MESSAGE);
  });
});
