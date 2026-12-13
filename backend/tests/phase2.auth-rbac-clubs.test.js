import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { CLUB_STATUS, NOTIFICATION_TYPES, ROLES } from '../src/constants/roles.js';
import { Notification } from '../src/models/Notification.js';
import { StudentRecord } from '../src/models/StudentRecord.js';
import { bootstrapMainAdmin } from '../src/scripts/createMainAdmin.js';
import { clearTestDatabase, startTestDatabase, stopTestDatabase } from './setup.js';

describe('Phase 2: Authentication, USN Verification, Club Management, Admin Endpoints & RBAC', () => {
  const app = createApp();

  async function createAndLoginMainAdmin() {
    await bootstrapMainAdmin({
      name: 'Chief Admin',
      email: 'mainadmin@college.edu',
      password: 'AdminSecret@2026!',
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'mainadmin@college.edu',
      password: 'AdminSecret@2026!',
    });
    expect(res.status).toBe(200);
    return res.body.data.token;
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

  it('blocks public Main Admin registration and rejects privilege injection via strict Zod schemas', async () => {
    const missingRoute = await request(app).post('/api/v1/auth/admin/register').send({
      email: 'attacker@college.edu',
      password: 'Password@123',
    });
    expect(missingRoute.status).toBe(404);

    await StudentRecord.create({
      usn: '1MS23CS010',
      fullName: 'Riya Nair',
      department: 'CSE',
      semester: 5,
    });

    const injectionAttempt = await request(app).post('/api/v1/auth/student/register').send({
      usn: '1MS23CS010',
      email: 'riya@college.edu',
      password: 'Student@2026!',
      role: ROLES.MAIN_ADMIN,
    });
    expect(injectionAttempt.status).toBe(400);
  });

  it('verifies authorized student USN, registers student securely, and prevents duplicate USN claims', async () => {
    const unknownUsn = await request(app)
      .post('/api/v1/auth/student/verify-usn')
      .send({ usn: '1MS23CS999' });
    expect(unknownUsn.status).toBe(404);

    await StudentRecord.create([
      {
        usn: '1MS23CS001',
        fullName: 'Aarav Sharma',
        department: 'CSE',
        semester: 5,
        isEligible: true,
      },
      {
        usn: '1MS23CS002',
        fullName: 'Ineligible Student',
        department: 'CSE',
        semester: 5,
        isEligible: false,
      },
    ]);

    const ineligibleRes = await request(app)
      .post('/api/v1/auth/student/verify-usn')
      .send({ usn: '1MS23CS002' });
    expect(ineligibleRes.status).toBe(403);

    const verifyRes = await request(app)
      .post('/api/v1/auth/student/verify-usn')
      .send({ usn: '1ms23cs001' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.usn).toBe('1MS23CS001');

    const weakPwdRes = await request(app).post('/api/v1/auth/student/register').send({
      usn: '1MS23CS001',
      email: 'aarav@college.edu',
      password: 'weak',
    });
    expect(weakPwdRes.status).toBe(400);

    const registerRes = await request(app).post('/api/v1/auth/student/register').send({
      usn: '1MS23CS001',
      email: 'aarav@college.edu',
      password: 'StudentPass@2026!',
    });
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.data.token).toBeTruthy();
    expect(registerRes.body.data.user.role).toBe(ROLES.STUDENT);
    expect(registerRes.body.data.user.passwordHash).toBeUndefined();

    // Second registration with same USN must be rejected
    const duplicateVerify = await request(app)
      .post('/api/v1/auth/student/verify-usn')
      .send({ usn: '1MS23CS001' });
    expect(duplicateVerify.status).toBe(409);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registerRes.body.data.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.usn).toBe('1MS23CS001');
  });

  it('handles club registration, approval workflow, notifications, login gating, and coordinator profile updates', async () => {
    const adminToken = await createAndLoginMainAdmin();

    const clubRegRes = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Kiran Patel',
      email: 'kiran@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'AI & ML Society',
      department: 'CSE',
      description: 'Exploring machine learning, data science, and practical AI systems.',
      facultyCoordinatorName: 'Dr. Meera Iyer',
      facultyCoordinatorEmail: 'meera@college.edu',
    });
    expect(clubRegRes.status).toBe(201);
    const clubId = clubRegRes.body.data.club._id;
    const coordId = clubRegRes.body.data.coordinator._id;

    // Pending club cannot log in
    const pendingLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'kiran@college.edu',
      password: 'ClubCoord@2026!',
    });
    expect(pendingLogin.status).toBe(403);
    expect(pendingLogin.body.code).toBe('CLUB_PENDING_APPROVAL');

    // Main Admin rejects first, then verifies rejection login & notification
    const rejectRes = await request(app)
      .patch(`/api/v1/admin/clubs/${clubId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: CLUB_STATUS.REJECTED,
        rejectionReason: 'Incomplete faculty endorsement details.',
      });
    expect(rejectRes.status).toBe(200);

    const rejectedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'kiran@college.edu',
      password: 'ClubCoord@2026!',
    });
    expect(rejectedLogin.status).toBe(403);
    expect(rejectedLogin.body.message).toContain('Incomplete faculty endorsement details.');

    // Main Admin approves club
    const approveRes = await request(app)
      .patch(`/api/v1/admin/clubs/${clubId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: CLUB_STATUS.APPROVED });
    expect(approveRes.status).toBe(200);

    const notifications = await Notification.find({ userId: coordId }).sort({ createdAt: 1 });
    expect(notifications.map((n) => n.type)).toEqual([
      NOTIFICATION_TYPES.CLUB_REJECTED,
      NOTIFICATION_TYPES.CLUB_APPROVED,
    ]);

    // Approved club coordinator logs in & updates own club profile
    const approvedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'kiran@college.edu',
      password: 'ClubCoord@2026!',
    });
    expect(approvedLogin.status).toBe(200);
    const clubToken = approvedLogin.body.data.token;

    const updateMyClubRes = await request(app)
      .patch('/api/v1/clubs/my')
      .set('Authorization', `Bearer ${clubToken}`)
      .send({
        description: 'Updated AI & ML Society description with hands-on workshops.',
        contactEmail: 'aiml-club@college.edu',
      });
    expect(updateMyClubRes.status).toBe(200);
    expect(updateMyClubRes.body.data.contactEmail).toBe('aiml-club@college.edu');

    // Coordinator cannot tamper with club status via /clubs/my
    const statusTamper = await request(app)
      .patch('/api/v1/clubs/my')
      .set('Authorization', `Bearer ${clubToken}`)
      .send({ status: CLUB_STATUS.REJECTED });
    expect(statusTamper.status).toBe(400);

    // Deactivating club immediately blocks coordinator's existing token
    await request(app)
      .patch(`/api/v1/admin/clubs/${clubId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: CLUB_STATUS.DEACTIVATED });

    const blockedAfterDeactivation = await request(app)
      .get('/api/v1/clubs/my')
      .set('Authorization', `Bearer ${clubToken}`);
    expect(blockedAfterDeactivation.status).toBe(403);
  });

  it('allows students to explore approved clubs only and forbids joining clubs or modifying admin resources', async () => {
    const adminToken = await createAndLoginMainAdmin();

    // Register approved and pending clubs
    const approvedClubReg = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Coord One',
      email: 'c1@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'Robotics Guild',
      department: 'ECE',
      description: 'Building autonomous robots and drones.',
      facultyCoordinatorName: 'Dr. Rao',
      facultyCoordinatorEmail: 'rao@college.edu',
    });
    const approvedClubId = approvedClubReg.body.data.club._id;

    const pendingClubReg = await request(app).post('/api/v1/auth/club/register').send({
      coordinatorName: 'Coord Two',
      email: 'c2@college.edu',
      password: 'ClubCoord@2026!',
      clubName: 'Pending Drama Club',
      department: 'HUM',
      description: 'Theatre and stage performances on campus.',
      facultyCoordinatorName: 'Prof. Sen',
      facultyCoordinatorEmail: 'sen@college.edu',
    });
    const pendingClubId = pendingClubReg.body.data.club._id;

    await request(app)
      .patch(`/api/v1/admin/clubs/${approvedClubId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: CLUB_STATUS.APPROVED });

    // Create student account
    await StudentRecord.create({
      usn: '1MS23CS050',
      fullName: 'Sneha Verma',
      department: 'CSE',
      semester: 3,
    });
    const studentReg = await request(app).post('/api/v1/auth/student/register').send({
      usn: '1MS23CS050',
      email: 'sneha@college.edu',
      password: 'StudentPass@2026!',
    });
    const studentToken = studentReg.body.data.token;

    // Student sees only approved clubs
    const exploreRes = await request(app)
      .get('/api/v1/clubs')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(exploreRes.status).toBe(200);
    expect(exploreRes.body.data).toHaveLength(1);
    expect(exploreRes.body.data[0].name).toBe('Robotics Guild');

    // Student cannot view unapproved club details
    const hiddenClubRes = await request(app)
      .get(`/api/v1/clubs/${pendingClubId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(hiddenClubRes.status).toBe(404);

    // No join-club route exists and student cannot edit clubs
    const joinAttempt = await request(app)
      .post(`/api/v1/clubs/${approvedClubId}/join`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(joinAttempt.status).toBe(404);

    const editAttempt = await request(app)
      .patch('/api/v1/clubs/my')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ description: 'Unauthorized edit attempt' });
    expect(editAttempt.status).toBe(403);

    // Student cannot access Main Admin endpoints
    const adminAttempt = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(adminAttempt.status).toBe(403);

    // Unauthenticated request returns 401
    const unauthAttempt = await request(app).get('/api/v1/clubs');
    expect(unauthAttempt.status).toBe(401);
  });

  it('supports Main Admin management endpoints (USN directory, management users, venues, user deactivation) with strict RBAC', async () => {
    const adminToken = await createAndLoginMainAdmin();

    // 1. Bulk & single USN records
    const bulkRes = await request(app)
      .post('/api/v1/admin/student-records/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        records: [
          { usn: '1MS23CS101', fullName: 'Student A', department: 'CSE', semester: 3 },
          { usn: '1MS23CS102', fullName: 'Student B', department: 'ISE', semester: 5 },
          { usn: '1MS23CS101', fullName: 'Duplicate A', department: 'CSE', semester: 3 },
        ],
      });
    expect(bulkRes.status).toBe(201);
    expect(bulkRes.body.data.insertedCount).toBe(2);
    expect(bulkRes.body.data.skippedCount).toBe(1);

    // 2. Create Management User (Principal) and verify RBAC restrictions
    const mgmtRes = await request(app)
      .post('/api/v1/admin/users/management')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Anand Kumar',
        email: 'principal@college.edu',
        password: 'Principal@2026!',
        role: ROLES.PRINCIPAL,
      });
    expect(mgmtRes.status).toBe(201);
    const principalId = mgmtRes.body.data._id;

    const principalLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'principal@college.edu',
      password: 'Principal@2026!',
    });
    expect(principalLogin.status).toBe(200);
    const principalToken = principalLogin.body.data.token;

    // Principal cannot create venues or access Main Admin mutation routes
    const principalCreateVenue = await request(app)
      .post('/api/v1/venues')
      .set('Authorization', `Bearer ${principalToken}`)
      .send({ name: 'Auditorium', building: 'Main Block', capacity: 300 });
    expect(principalCreateVenue.status).toBe(403);

    // 3. Main Admin creates & updates venue; Principal can read venues
    const venueRes = await request(app)
      .post('/api/v1/venues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Main Auditorium',
        building: 'Block A',
        capacity: 300,
        amenities: ['Projector', 'Audio System'],
      });
    expect(venueRes.status).toBe(201);

    const listVenuesRes = await request(app)
      .get('/api/v1/venues')
      .set('Authorization', `Bearer ${principalToken}`);
    expect(listVenuesRes.status).toBe(200);
    expect(listVenuesRes.body.data).toHaveLength(1);

    // 4. Deactivating Principal immediately invalidates their active JWT
    const deactivateRes = await request(app)
      .patch(`/api/v1/admin/users/${principalId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);

    const blockedPrincipalMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${principalToken}`);
    expect(blockedPrincipalMe.status).toBe(403);
  });
});
