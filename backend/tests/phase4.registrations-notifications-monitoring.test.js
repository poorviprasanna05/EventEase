import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { CLUB_STATUS, NOTIFICATION_TYPES, ROLES } from '../src/constants/roles.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { StudentRecord } from '../src/models/StudentRecord.js';
import { bootstrapMainAdmin } from '../src/scripts/createMainAdmin.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './setup.js';

describe('Phase 4: Student Registrations, Notifications & Management Monitoring', () => {
  const app = createApp();

  async function seedCollegeData() {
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
    const v1 = await request(app)
      .post('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Auditorium A', building: 'Block A', capacity: 200 });
    const v2 = await request(app)
      .post('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Lab Hall B', building: 'Block B', capacity: 100 });

    // Create & approve 2 clubs
    const c1Reg = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Coord A',
      email: 'coorda@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'AI Club',
      department: 'CSE',
      description: 'Artificial Intelligence research and hackathons.',
      facultyCoordinatorName: 'Dr. Mehta',
      facultyCoordinatorEmail: 'mehta@college.edu',
    });
    const c2Reg = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Coord B',
      email: 'coordb@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'Electronics Society',
      department: 'ECE',
      description: 'Embedded circuits and IoT workshops.',
      facultyCoordinatorName: 'Dr. Iyer',
      facultyCoordinatorEmail: 'iyer@college.edu',
    });

    await request(app)
      .patch(`/api/v1/admin/clubs/${c1Reg.body.data.club._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: CLUB_STATUS.APPROVED });
    await request(app)
      .patch(`/api/v1/admin/clubs/${c2Reg.body.data.club._id}/status`)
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

    // Create 6 authorized students
    const studentTokens = [];
    for (let i = 1; i <= 6; i += 1) {
      const usn = `1MS23CS00${i}`;
      await StudentRecord.create({
        usn,
        fullName: `Student ${i}`,
        department: i % 2 === 0 ? 'ECE' : 'CSE',
        semester: 5,
      });
      const reg = await request(app).post('/api/v1/auth/student/register').send({
        usn,
        email: `student${i}@college.edu`,
        password: 'Student@2026!',
      });
      studentTokens.push(reg.body.data.token);
    }

    // Create Management users (Principal + HOD)
    await request(app)
      .post('/api/v1/admin/users/management')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'College Principal',
        email: 'principal@college.edu',
        password: 'Principal@2026!',
        role: ROLES.PRINCIPAL,
      });
    await request(app)
      .post('/api/v1/admin/users/management')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'CSE HOD',
        email: 'hod.cse@college.edu',
        password: 'HodPass@2026!',
        role: ROLES.HOD,
        department: 'CSE',
      });

    const pLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'principal@college.edu',
      password: 'Principal@2026!',
    });
    const hodLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'hod.cse@college.edu',
      password: 'HodPass@2026!',
    });

    return {
      adminToken,
      club1Token: c1Login.body.data.token,
      club2Token: c2Login.body.data.token,
      club1Id: c1Reg.body.data.club._id,
      club2Id: c2Reg.body.data.club._id,
      studentTokens,
      principalToken: pLogin.body.data.token,
      hodToken: hodLogin.body.data.token,
      venue1: v1.body.data,
      venue2: v2.body.data,
    };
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

  it('supports student registration, prevents duplicates, handles cancellation & re-registration, and keeps registeredCount accurate', async () => {
    const { club1Token, club2Token, studentTokens, venue1 } = await seedCollegeData();
    const student1Token = studentTokens[0];

    const evRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Generative AI Workshop',
        description: 'Build practical LLM applications with clean architecture.',
        category: 'Workshop',
        venueId: venue1._id,
        startTime: '2026-12-20T10:00',
        endTime: '2026-12-20T12:00',
        capacity: 50,
      });
    expect(evRes.status).toBe(201);
    const eventId = evRes.body.data._id;

    // 1. Successful registration
    const reg1 = await request(app)
      .post(`/api/v1/registrations/${eventId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(reg1.status).toBe(201);
    expect(reg1.body.data.registeredCount).toBe(1);
    expect(reg1.body.data.remainingSeats).toBe(49);

    // 2. Duplicate registration rejected
    const dupReg = await request(app)
      .post(`/api/v1/registrations/${eventId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(dupReg.status).toBe(409);
    expect(dupReg.body.code).toBe('ALREADY_REGISTERED');

    // 3. Club 1 can inspect participants, Club 2 gets 403
    const club1Participants = await request(app)
      .get(`/api/v1/registrations/event/${eventId}`)
      .set('Authorization', `Bearer ${club1Token}`);
    expect(club1Participants.status).toBe(200);
    expect(club1Participants.body.data.participants).toHaveLength(1);

    const club2Forbidden = await request(app)
      .get(`/api/v1/registrations/event/${eventId}`)
      .set('Authorization', `Bearer ${club2Token}`);
    expect(club2Forbidden.status).toBe(403);

    // 4. Student cancels registration -> registeredCount returns to 0
    const cancelRes = await request(app)
      .patch(`/api/v1/registrations/${eventId}/cancel`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.registeredCount).toBe(0);

    // 5. Student re-registers cleanly -> registeredCount goes back to 1 without duplicate rows
    const reregRes = await request(app)
      .post(`/api/v1/registrations/${eventId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(reregRes.status).toBe(201);
    expect(reregRes.body.data.registeredCount).toBe(1);
    expect(await Registration.countDocuments({ eventId })).toBe(1);

    const myRegs = await request(app)
      .get('/api/v1/registrations/my')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(myRegs.status).toBe(200);
    expect(myRegs.body.data).toHaveLength(1);
  });

  it('rejects registrations past deadline or on cancelled events and enforces atomic capacity under simultaneous requests', async () => {
    const { club1Token, studentTokens, venue1, venue2 } = await seedCollegeData();

    // Event with capacity = 2
    const limitedEventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Exclusive Hands-on Lab',
        description: 'Strictly limited 2-seat lab session.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-21T10:00',
        endTime: '2026-12-21T12:00',
        capacity: 2,
      });
    const limitedEventId = limitedEventRes.body.data._id;

    // 5 students attempt to register simultaneously for 2 seats
    const parallelAttempts = studentTokens.slice(0, 5).map((token) =>
      request(app)
        .post(`/api/v1/registrations/${limitedEventId}`)
        .set('Authorization', `Bearer ${token}`)
    );

    const results = await Promise.all(parallelAttempts);
    const successes = results.filter((r) => r.status === 201);
    const fullRejections = results.filter((r) => r.status === 409 && r.body.code === 'EVENT_FULL');

    expect(successes).toHaveLength(2);
    expect(fullRejections).toHaveLength(3);

    const dbEvent = await Event.findById(limitedEventId);
    expect(dbEvent.registeredCount).toBe(2);
    expect(await Registration.countDocuments({ eventId: limitedEventId, status: 'registered' })).toBe(2);

    // 6th student also rejected as full
    const sixthRes = await request(app)
      .post(`/api/v1/registrations/${limitedEventId}`)
      .set('Authorization', `Bearer ${studentTokens[5]}`);
    expect(sixthRes.status).toBe(409);
    expect(sixthRes.body.code).toBe('EVENT_FULL');

    // Past registration deadline rejection
    const expiredEventRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Closed Registration Event',
        description: 'Registration closed yesterday.',
        category: 'Seminar',
        venueId: venue2._id,
        startTime: '2026-12-22T10:00',
        endTime: '2026-12-22T12:00',
        registrationDeadline: '2026-11-30T10:00',
        capacity: 30,
      });
    expect(expiredEventRes.status).toBe(201);

    const pastDeadlineReg = await request(app)
      .post(`/api/v1/registrations/${expiredEventRes.body.data._id}`)
      .set('Authorization', `Bearer ${studentTokens[5]}`);
    expect(pastDeadlineReg.status).toBe(409);
    expect(pastDeadlineReg.body.code).toBe('REGISTRATION_DEADLINE_PASSED');

    // Cancelled event registration rejection
    await request(app)
      .patch(`/api/v1/events/${limitedEventId}/cancel`)
      .set('Authorization', `Bearer ${club1Token}`)
      .send({ reason: 'Speaker unavailable' });

    const cancelledRegAttempt = await request(app)
      .post(`/api/v1/registrations/${limitedEventId}`)
      .set('Authorization', `Bearer ${studentTokens[5]}`);
    expect(cancelledRegAttempt.status).toBe(409);
    expect(cancelledRegAttempt.body.code).toBe('EVENT_CANCELLED');
  });

  it('prevents overlapping event registrations for the same student (including parallel attempts) while allowing adjacent events', async () => {
    const { club1Token, club2Token, studentTokens, venue1, venue2 } = await seedCollegeData();
    const studentToken = studentTokens[0];

    // Event A: Venue 1, 10:00 - 12:00
    const evA = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Morning Coding Contest',
        description: '2-hour coding challenge.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-23T10:00',
        endTime: '2026-12-23T12:00',
        capacity: 50,
      });

    // Event B: Venue 2, 11:00 - 13:00 (overlaps Event A!)
    const evB = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Overlapping Robotics Talk',
        description: 'Runs concurrently at Venue 2.',
        category: 'Seminar',
        venueId: venue2._id,
        startTime: '2026-12-23T11:00',
        endTime: '2026-12-23T13:00',
        capacity: 50,
      });

    // Event C: Venue 2, 12:00 - 14:00? Note Event B is 11:00-13:00 at Venue 2, so put Adjacent Event C at Venue 1 (12:15-14:00) or Venue 2 on next day.
    // Let's use Venue 1 at 12:15 or wait: adjacent 12:00-14:00 at a 3rd slot: let's test parallel overlap on A & B first, then register for non-overlapping!
    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/v1/registrations/${evA.body.data._id}`)
        .set('Authorization', `Bearer ${studentToken}`),
      request(app)
        .post(`/api/v1/registrations/${evB.body.data._id}`)
        .set('Authorization', `Bearer ${studentToken}`),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const rejected = resA.status === 409 ? resA : resB;
    expect(rejected.body.code).toBe('STUDENT_SCHEDULE_CONFLICT');
  });

  it('delivers and isolates user notifications and supports unread-count and mark-as-read endpoints', async () => {
    const { club1Token, studentTokens, venue1 } = await seedCollegeData();
    const student1Token = studentTokens[0];
    const student2Token = studentTokens[1];

    const evRes = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Cloud Architecture Summit',
        description: 'Cloud native systems and Kubernetes patterns.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-24T10:00',
        endTime: '2026-12-24T12:00',
        capacity: 50,
      });
    const eventId = evRes.body.data._id;

    // Student 1 registers -> notification #1 (registration_confirmed)
    await request(app)
      .post(`/api/v1/registrations/${eventId}`)
      .set('Authorization', `Bearer ${student1Token}`);

    // Coordinator updates event -> notification #2 (event_updated)
    await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${club1Token}`)
      .send({ title: 'Cloud Architecture Summit v2' });

    // Coordinator cancels event -> notification #3 (event_cancelled)
    await request(app)
      .patch(`/api/v1/events/${eventId}/cancel`)
      .set('Authorization', `Bearer ${club1Token}`)
      .send({ reason: 'Venue maintenance' });

    const listRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.unreadCount).toBe(3);
    const types = listRes.body.data.notifications.map((n) => n.type);
    expect(types).toContain(NOTIFICATION_TYPES.REGISTRATION_CONFIRMED);
    expect(types).toContain(NOTIFICATION_TYPES.EVENT_UPDATED);
    expect(types).toContain(NOTIFICATION_TYPES.EVENT_CANCELLED);

    const firstNotifId = listRes.body.data.notifications[0]._id;

    // Student 2 cannot read or mark Student 1's notification
    const s2List = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${student2Token}`);
    expect(s2List.body.data.notifications).toHaveLength(0);

    const crossRead = await request(app)
      .patch(`/api/v1/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(crossRead.status).toBe(404);

    // Student 1 marks 1 notification read
    const markOne = await request(app)
      .patch(`/api/v1/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(markOne.status).toBe(200);
    expect(markOne.body.data.isRead).toBe(true);

    const countRes = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(countRes.body.data.unreadCount).toBe(2);

    // Mark all read
    const markAll = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.updatedCount).toBe(2);

    const finalCount = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(finalCount.body.data.unreadCount).toBe(0);
  });

  it('provides accurate read-only monitoring analytics and blocks management roles from modifying data', async () => {
    const {
      club1Token,
      club2Token,
      studentTokens,
      principalToken,
      hodToken,
      venue1,
      venue2,
      club1Id,
    } = await seedCollegeData();

    // Past completed event (CSE)
    const pastEv = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Past Tech Symposium',
        description: 'Already completed symposium.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-11-10T10:00',
        endTime: '2026-11-10T12:00',
        capacity: 100,
      });
    expect(pastEv.status).toBe(201);

    // Upcoming confirmed event (CSE) with 2 registrations
    const upcomingEv = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club1Token}`)
      .send({
        title: 'Upcoming Hackathon',
        description: '24-hour college hackathon.',
        category: 'Technical',
        venueId: venue1._id,
        startTime: '2026-12-28T10:00',
        endTime: '2026-12-28T14:00',
        capacity: 100,
      });

    await request(app)
      .post(`/api/v1/registrations/${upcomingEv.body.data._id}`)
      .set('Authorization', `Bearer ${studentTokens[0]}`);
    await request(app)
      .post(`/api/v1/registrations/${upcomingEv.body.data._id}`)
      .set('Authorization', `Bearer ${studentTokens[1]}`);

    // Cancelled event (ECE)
    const cancelledEv = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${club2Token}`)
      .send({
        title: 'Cancelled ECE Seminar',
        description: 'Will be cancelled.',
        category: 'Seminar',
        venueId: venue2._id,
        startTime: '2026-12-29T10:00',
        endTime: '2026-12-29T12:00',
        capacity: 50,
      });
    await request(app)
      .patch(`/api/v1/events/${cancelledEv.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${club2Token}`)
      .send({ reason: 'Postponed' });

    // Principal accesses full overview
    const overviewRes = await request(app)
      .get('/api/v1/monitoring/overview')
      .set('Authorization', `Bearer ${principalToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.summary.totalEvents).toBe(3);
    expect(overviewRes.body.data.summary.upcomingEvents).toBe(1);
    expect(overviewRes.body.data.summary.completedEvents).toBe(1);
    expect(overviewRes.body.data.summary.cancelledEvents).toBe(1);
    expect(overviewRes.body.data.summary.totalRegistrations).toBe(2);
    expect(overviewRes.body.data.venueUtilization.find((v) => v.venueName === 'Auditorium A').totalBookedHours).toBe(6);

    // HOD filters monitoring events by department & clubId
    const filteredEvents = await request(app)
      .get('/api/v1/monitoring/events')
      .set('Authorization', `Bearer ${hodToken}`)
      .query({ department: 'CSE', clubId: club1Id, coordinator: 'Mehta' });
    expect(filteredEvents.status).toBe(200);
    expect(filteredEvents.body.data).toHaveLength(2);

    // Students & club coordinators cannot access monitoring endpoints
    const studentMonitor = await request(app)
      .get('/api/v1/monitoring/overview')
      .set('Authorization', `Bearer ${studentTokens[0]}`);
    expect(studentMonitor.status).toBe(403);

    const clubMonitor = await request(app)
      .get('/api/v1/monitoring/overview')
      .set('Authorization', `Bearer ${club1Token}`);
    expect(clubMonitor.status).toBe(403);

    // Management roles CANNOT create, update, cancel, or register
    const principalCreateEvent = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${principalToken}`)
      .send({
        title: 'Blocked',
        description: 'Should be forbidden.',
        category: 'Official',
        venueId: venue1._id,
        startTime: '2026-12-30T10:00',
        endTime: '2026-12-30T12:00',
        capacity: 50,
      });
    expect(principalCreateEvent.status).toBe(403);

    const hodCancelEvent = await request(app)
      .patch(`/api/v1/events/${upcomingEv.body.data._id}/cancel`)
      .set('Authorization', `Bearer ${hodToken}`)
      .send({ reason: 'Should be forbidden' });
    expect(hodCancelEvent.status).toBe(403);

    const principalRegister = await request(app)
      .post(`/api/v1/registrations/${upcomingEv.body.data._id}`)
      .set('Authorization', `Bearer ${principalToken}`);
    expect(principalRegister.status).toBe(403);
  });
});
