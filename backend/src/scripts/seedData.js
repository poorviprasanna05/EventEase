import { DateTime } from 'luxon';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  CLUB_STATUS,
  COLLEGE_TIMEZONE,
  EVENT_STATUS,
  NOTIFICATION_TYPES,
  REGISTRATION_STATUS,
  ROLES,
} from '../constants/roles.js';
import { Club } from '../models/Club.js';
import { Event } from '../models/Event.js';
import { Notification } from '../models/Notification.js';
import { Registration } from '../models/Registration.js';
import { StudentRecord } from '../models/StudentRecord.js';
import { User } from '../models/User.js';
import { Venue } from '../models/Venue.js';
import { hashPassword, strongPasswordSchema } from '../utils/password.js';
import { formatCollegeDateTime } from '../utils/timezone.js';
import { runInTransaction } from '../utils/transaction.js';

const DEMO_EMAIL_SUFFIX = '@demo.eventease.edu';
const DEMO_USN_PREFIX = '1MS23DEMO';

function istDateAt(daysOffset, hour, minute = 0) {
  return DateTime.now()
    .setZone(COLLEGE_TIMEZONE)
    .plus({ days: daysOffset })
    .set({ hour, minute, second: 0, millisecond: 0 })
    .toUTC()
    .toJSDate();
}

const DEMO_STUDENT_RECORDS = [
  {
    usn: '1MS23DEMO01',
    fullName: 'Aarav Sharma (Demo)',
    department: 'CSE',
    semester: 5,
    collegeEmail: `student.aarav${DEMO_EMAIL_SUFFIX}`,
    claimAccount: true,
  },
  {
    usn: '1MS23DEMO02',
    fullName: 'Priya Nair (Demo)',
    department: 'ISE',
    semester: 5,
    collegeEmail: `student.priya${DEMO_EMAIL_SUFFIX}`,
    claimAccount: true,
  },
  {
    usn: '1MS23DEMO03',
    fullName: 'Rohan Kulkarni (Demo)',
    department: 'ECE',
    semester: 3,
    collegeEmail: `student.rohan${DEMO_EMAIL_SUFFIX}`,
    claimAccount: true,
  },
  {
    usn: '1MS23DEMO04',
    fullName: 'Ananya Rao (Demo)',
    department: 'CSE',
    semester: 7,
    collegeEmail: `student.ananya${DEMO_EMAIL_SUFFIX}`,
    claimAccount: true,
  },
  // Left unclaimed so you can test the 2-step USN Verification -> Student Registration flow
  {
    usn: '1MS23DEMO05',
    fullName: 'Vikram Menon (Demo Unclaimed)',
    department: 'MECH',
    semester: 3,
    collegeEmail: `student.vikram${DEMO_EMAIL_SUFFIX}`,
    claimAccount: false,
  },
  {
    usn: '1MS23DEMO06',
    fullName: 'Sneha Reddy (Demo Unclaimed)',
    department: 'ECE',
    semester: 5,
    collegeEmail: `student.sneha${DEMO_EMAIL_SUFFIX}`,
    claimAccount: false,
  },
];

const DEMO_MANAGEMENT_USERS = [
  {
    name: 'Dr. Anand Krishnan (Demo Principal)',
    email: `principal${DEMO_EMAIL_SUFFIX}`,
    role: ROLES.PRINCIPAL,
  },
  {
    name: 'Dr. Kavitha Deshmukh (Demo Dean)',
    email: `dean${DEMO_EMAIL_SUFFIX}`,
    role: ROLES.DEAN,
  },
  {
    name: 'Dr. Rajeshwari Hegde (Demo CSE HOD)',
    email: `hod.cse${DEMO_EMAIL_SUFFIX}`,
    role: ROLES.HOD,
    department: 'CSE',
  },
  {
    name: 'Prof. Arvind Bhat (Demo ECE DHOD)',
    email: `dhod.ece${DEMO_EMAIL_SUFFIX}`,
    role: ROLES.DHOD,
    department: 'ECE',
  },
];

const DEMO_VENUES = [
  {
    name: 'Demo Main Auditorium',
    building: 'Academic Block A',
    capacity: 300,
    amenities: ['4K Projector', 'Dolby Audio', 'Stage Lighting', 'AC'],
    isActive: true,
  },
  {
    name: 'Demo Seminar Hall B',
    building: 'Engineering Block B',
    capacity: 120,
    amenities: ['Smart Board', 'AC', 'Video Conferencing'],
    isActive: true,
  },
  {
    name: 'Demo Innovation Lab 204',
    building: 'CS & IT Wing',
    capacity: 60,
    amenities: ['Workstations', 'High-Speed Wi-Fi'],
    isActive: true,
  },
];

const DEMO_CLUBS = [
  {
    key: 'aiml',
    coordinatorName: 'Kiran Patel (Demo)',
    coordinatorEmail: `coord.aiml${DEMO_EMAIL_SUFFIX}`,
    clubName: 'Demo AI & ML Society',
    department: 'CSE',
    description: 'Student-led artificial intelligence, data science, and machine learning guild.',
    facultyCoordinatorName: 'Dr. Meera Iyer',
    facultyCoordinatorEmail: `faculty.meera${DEMO_EMAIL_SUFFIX}`,
    status: CLUB_STATUS.APPROVED,
  },
  {
    key: 'robotics',
    coordinatorName: 'Neha Verma (Demo)',
    coordinatorEmail: `coord.robotics${DEMO_EMAIL_SUFFIX}`,
    clubName: 'Demo Robotics & IoT Guild',
    department: 'ECE',
    description: 'Autonomous robotics, embedded systems, and drone prototyping club.',
    facultyCoordinatorName: 'Dr. Suresh Rao',
    facultyCoordinatorEmail: `faculty.rao${DEMO_EMAIL_SUFFIX}`,
    status: CLUB_STATUS.APPROVED,
  },
  {
    key: 'literary',
    coordinatorName: 'Siddharth Joshi (Demo)',
    coordinatorEmail: `coord.literary${DEMO_EMAIL_SUFFIX}`,
    clubName: 'Demo Literary & Debate Forum',
    department: 'ISE',
    description: 'Parliamentary debates, creative writing, and campus communication events.',
    facultyCoordinatorName: 'Prof. Nandini Sen',
    facultyCoordinatorEmail: `faculty.sen${DEMO_EMAIL_SUFFIX}`,
    status: CLUB_STATUS.APPROVED,
  },
  {
    key: 'cyber_pending',
    coordinatorName: 'Arjun Kapoor (Demo)',
    coordinatorEmail: `coord.cyber${DEMO_EMAIL_SUFFIX}`,
    clubName: 'Demo CyberSecurity & CTF Club',
    department: 'CSE',
    description: 'Ethical hacking, Capture The Flag competitions, and network defense.',
    facultyCoordinatorName: 'Dr. Vivek Malhotra',
    facultyCoordinatorEmail: `faculty.vivek${DEMO_EMAIL_SUFFIX}`,
    status: CLUB_STATUS.PENDING,
  },
];

/**
 * Non-destructive, idempotent demo seed function.
 * Never deletes or overwrites existing records.
 */
export async function seedDemoData({ demoPassword } = {}) {
  const password = demoPassword ?? process.env.DEMO_ACCOUNT_PASSWORD;
  if (!password) {
    throw new Error(
      'DEMO_ACCOUNT_PASSWORD is required (set it in backend/.env or pass it in the environment before running `npm run seed`).'
    );
  }
  strongPasswordSchema.parse(password);

  const passwordHash = await hashPassword(password);
  const summary = {
    studentRecordsCreated: 0,
    usersCreated: 0,
    venuesCreated: 0,
    clubsCreated: 0,
    eventsCreated: 0,
    registrationsCreated: 0,
  };

  return runInTransaction(async (session) => {
    // 1. Seed StudentRecords & Student Users
    const demoStudents = [];
    for (const item of DEMO_STUDENT_RECORDS) {
      let record = await StudentRecord.findOne({ usn: item.usn }).session(session);
      if (!record) {
        [record] = await StudentRecord.create(
          [
            {
              usn: item.usn,
              fullName: item.fullName,
              department: item.department,
              semester: item.semester,
              collegeEmail: item.collegeEmail,
              isEligible: true,
              isRegistered: item.claimAccount,
            },
          ],
          { session }
        );
        summary.studentRecordsCreated += 1;
      }

      if (item.claimAccount) {
        let studentUser = await User.findOne({ email: item.collegeEmail }).session(session);
        if (!studentUser) {
          [studentUser] = await User.create(
            [
              {
                name: item.fullName,
                email: item.collegeEmail,
                passwordHash,
                role: ROLES.STUDENT,
                usn: item.usn,
                department: item.department,
                isActive: true,
              },
            ],
            { session }
          );
          if (!record.isRegistered) {
            record.isRegistered = true;
            await record.save({ session });
          }
          summary.usersCreated += 1;
        }
        demoStudents.push(studentUser);
      }
    }

    // 2. Seed Management Users (Principal, Dean, HOD, DHOD)
    for (const mgmt of DEMO_MANAGEMENT_USERS) {
      const existing = await User.findOne({ email: mgmt.email }).session(session);
      if (!existing) {
        await User.create(
          [
            {
              name: mgmt.name,
              email: mgmt.email,
              passwordHash,
              role: mgmt.role,
              department: mgmt.department,
              isActive: true,
            },
          ],
          { session }
        );
        summary.usersCreated += 1;
      }
    }

    // 3. Seed Venues
    const venueByName = new Map();
    for (const v of DEMO_VENUES) {
      let venue = await Venue.findOne({ name: v.name }).session(session);
      if (!venue) {
        [venue] = await Venue.create([v], { session });
        summary.venuesCreated += 1;
      }
      venueByName.set(v.name, venue);
    }

    // 4. Seed Clubs & Club Coordinator Users
    const clubByKey = new Map();
    for (const c of DEMO_CLUBS) {
      let coord = await User.findOne({ email: c.coordinatorEmail }).session(session);
      if (!coord) {
        [coord] = await User.create(
          [
            {
              name: c.coordinatorName,
              email: c.coordinatorEmail,
              passwordHash,
              role: ROLES.CLUB_ADMIN,
              department: c.department,
              isActive: true,
            },
          ],
          { session }
        );
        summary.usersCreated += 1;
      }

      let club = await Club.findOne({ name: c.clubName }).session(session);
      if (!club) {
        [club] = await Club.create(
          [
            {
              name: c.clubName,
              department: c.department,
              description: c.description,
              contactEmail: c.coordinatorEmail,
              facultyCoordinatorName: c.facultyCoordinatorName,
              facultyCoordinatorEmail: c.facultyCoordinatorEmail,
              adminUserId: coord._id,
              status: c.status,
              reviewedAt: c.status === CLUB_STATUS.APPROVED ? new Date() : undefined,
            },
          ],
          { session }
        );
        summary.clubsCreated += 1;
      }

      if (!coord.clubId || coord.clubId.toString() !== club._id.toString()) {
        coord.clubId = club._id;
        await coord.save({ session });
      }

      clubByKey.set(c.key, { club, coord });
    }

    // 5. Seed Realistic Events (respecting 15-min venue buffer & multi-venue parallelism)
    const demoEventsSpec = [
      {
        title: '[Demo] Annual Tech Orientation',
        description: 'Completed introductory session welcoming students to campus technical clubs.',
        category: 'Seminar',
        clubKey: 'aiml',
        venueName: 'Demo Main Auditorium',
        startTime: istDateAt(-7, 10, 0),
        endTime: istDateAt(-7, 12, 0),
        capacity: 200,
        status: EVENT_STATUS.CONFIRMED,
        isCollegeWideExclusive: false,
      },
      {
        title: '[Demo] Generative AI & LLM Bootcamp',
        description: 'Hands-on session covering prompt engineering, RAG, and MERN AI integration.',
        category: 'Workshop',
        clubKey: 'aiml',
        venueName: 'Demo Main Auditorium',
        startTime: istDateAt(3, 10, 0),
        endTime: istDateAt(3, 12, 0),
        capacity: 120,
        status: EVENT_STATUS.CONFIRMED,
        isCollegeWideExclusive: false,
      },
      {
        // Simultaneous event at a DIFFERENT venue
        title: '[Demo] Autonomous Drone Assembly Lab',
        description: 'Build and calibrate flight controllers simultaneously in Seminar Hall B.',
        category: 'Technical',
        clubKey: 'robotics',
        venueName: 'Demo Seminar Hall B',
        startTime: istDateAt(3, 10, 0),
        endTime: istDateAt(3, 12, 0),
        capacity: 60,
        status: EVENT_STATUS.CONFIRMED,
        isCollegeWideExclusive: false,
      },
      {
        // Same venue respecting exact 15-minute preparation buffer (starts at 12:15 after 12:00)
        title: '[Demo] Parliamentary Debate Finals',
        description: 'Inter-departmental debate finals scheduled with a 15-minute venue prep buffer.',
        category: 'Cultural',
        clubKey: 'literary',
        venueName: 'Demo Main Auditorium',
        startTime: istDateAt(3, 12, 15),
        endTime: istDateAt(3, 14, 15),
        capacity: 150,
        status: EVENT_STATUS.CONFIRMED,
        isCollegeWideExclusive: false,
      },
      {
        // College-wide exclusive event
        title: '[Demo] Annual Innovation Convocation',
        description: 'College-wide exclusive flagship address blocking overlapping slots across venues.',
        category: 'Official',
        clubKey: 'aiml',
        venueName: 'Demo Main Auditorium',
        startTime: istDateAt(7, 10, 0),
        endTime: istDateAt(7, 12, 30),
        capacity: 300,
        status: EVENT_STATUS.CONFIRMED,
        isCollegeWideExclusive: true,
      },
      {
        // Cancelled event (does not block venue)
        title: '[Demo] Legacy Hardware Showcase (Cancelled)',
        description: 'Sample cancelled event demonstrating slot release and cancellation status.',
        category: 'Seminar',
        clubKey: 'robotics',
        venueName: 'Demo Innovation Lab 204',
        startTime: istDateAt(4, 14, 0),
        endTime: istDateAt(4, 16, 0),
        capacity: 40,
        status: EVENT_STATUS.CANCELLED,
        cancellationReason: 'Speaker rescheduled to next month.',
        isCollegeWideExclusive: false,
      },
    ];

    const createdEvents = [];
    for (const spec of demoEventsSpec) {
      const { club, coord } = clubByKey.get(spec.clubKey);
      const venue = venueByName.get(spec.venueName);

      let ev = await Event.findOne({ title: spec.title }).session(session);
      if (!ev) {
        [ev] = await Event.create(
          [
            {
              title: spec.title,
              description: spec.description,
              category: spec.category,
              department: club.department,
              clubId: club._id,
              venueId: venue._id,
              createdBy: coord._id,
              facultyCoordinatorName: club.facultyCoordinatorName,
              startTime: spec.startTime,
              endTime: spec.endTime,
              registrationDeadline: spec.startTime,
              isCollegeWideExclusive: spec.isCollegeWideExclusive,
              capacity: spec.capacity,
              registeredCount: 0,
              status: spec.status,
              ...(spec.status === EVENT_STATUS.CANCELLED
                ? {
                    cancelledAt: new Date(),
                    cancelledBy: coord._id,
                    cancellationReason: spec.cancellationReason,
                  }
                : {}),
            },
          ],
          { session }
        );
        summary.eventsCreated += 1;
      }
      createdEvents.push({ ev, venue });
    }

    // 6. Seed non-overlapping Student Registrations & Notifications
    const aiBootcamp = createdEvents.find((e) => e.ev.title.includes('Generative AI'));
    const droneLab = createdEvents.find((e) => e.ev.title.includes('Drone Assembly'));
    const debateFinals = createdEvents.find((e) => e.ev.title.includes('Debate Finals'));
    const convocation = createdEvents.find((e) => e.ev.title.includes('Convocation'));

    const pairs = [
      { student: demoStudents[0], target: aiBootcamp },
      { student: demoStudents[0], target: debateFinals },
      { student: demoStudents[0], target: convocation },
      { student: demoStudents[1], target: aiBootcamp },
      { student: demoStudents[1], target: convocation },
      { student: demoStudents[2], target: droneLab },
      { student: demoStudents[3], target: droneLab },
      { student: demoStudents[3], target: debateFinals },
    ];

    for (const { student, target } of pairs) {
      if (!student || !target) continue;
      const existingReg = await Registration.findOne({
        studentId: student._id,
        eventId: target.ev._id,
      }).session(session);

      if (!existingReg) {
        await Registration.create(
          [
            {
              eventId: target.ev._id,
              studentId: student._id,
              status: REGISTRATION_STATUS.REGISTERED,
              registeredAt: new Date(),
            },
          ],
          { session }
        );
        await Event.updateOne(
          { _id: target.ev._id },
          { $inc: { registeredCount: 1 } },
          { session }
        );
        await Notification.create(
          [
            {
              userId: student._id,
              type: NOTIFICATION_TYPES.REGISTRATION_CONFIRMED,
              title: 'Registration Confirmed',
              message: `You are registered for "${target.ev.title}" at ${target.venue.name} on ${formatCollegeDateTime(target.ev.startTime)?.display}.`,
              relatedEntityType: 'event',
              relatedEntityId: target.ev._id,
            },
          ],
          { session }
        );
        summary.registrationsCreated += 1;
      }
    }

    return summary;
  });
}

/**
 * Safely deletes ONLY clearly tagged demo records (`@demo.eventease.edu`, `1MS23DEMO*`, `[Demo] ...`),
 * leaving any real production or user-created data untouched.
 */
export async function resetDemoData() {
  return runInTransaction(async (session) => {
    const demoUsers = await User.find({ email: new RegExp(`${DEMO_EMAIL_SUFFIX}$`, 'i') })
      .select('_id')
      .session(session);
    const demoUserIds = demoUsers.map((u) => u._id);

    const demoEvents = await Event.find({ title: /^\[Demo\]/ }).select('_id').session(session);
    const demoEventIds = demoEvents.map((e) => e._id);

    await Notification.deleteMany({ userId: { $in: demoUserIds } }).session(session);
    await Registration.deleteMany({
      $or: [{ studentId: { $in: demoUserIds } }, { eventId: { $in: demoEventIds } }],
    }).session(session);
    await Event.deleteMany({ _id: { $in: demoEventIds } }).session(session);
    await Club.deleteMany({ name: /^Demo / }).session(session);
    await Venue.deleteMany({ name: /^Demo / }).session(session);
    await StudentRecord.deleteMany({ usn: new RegExp(`^${DEMO_USN_PREFIX}`) }).session(session);
    await User.deleteMany({ _id: { $in: demoUserIds } }).session(session);

    return { reset: true };
  });
}

const isDirectExecution =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectExecution) {
  (async () => {
    try {
      await connectDB();
      const shouldReset = process.argv.includes('--reset-demo');
      if (shouldReset) {
        await resetDemoData();
        console.log('Demo records cleared safely (real records preserved).');
      }
      const summary = await seedDemoData();
      console.log('Demo seed completed:', summary);
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      console.error('Demo seed failed:', error.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}
