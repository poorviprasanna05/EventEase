import { CLUB_STATUS, EVENT_STATUS, REGISTRATION_STATUS } from '../constants/roles.js';
import { Club } from '../models/Club.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { Venue } from '../models/Venue.js';
import { ApiError } from '../utils/ApiError.js';
import { formatCollegeDateTime, parseCollegeDateTime } from '../utils/timezone.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildEventFilter(filters = {}) {
  const query = {};

  if (filters.clubId) query.clubId = filters.clubId;
  if (filters.venueId) query.venueId = filters.venueId;
  if (filters.status) query.status = filters.status;
  if (filters.department) {
    query.department = new RegExp(`^${escapeRegex(filters.department)}$`, 'i');
  }
  if (filters.coordinator) {
    query.facultyCoordinatorName = new RegExp(escapeRegex(filters.coordinator), 'i');
  }
  if (filters.q) {
    const regex = new RegExp(escapeRegex(filters.q), 'i');
    query.$or = [{ title: regex }, { description: regex }, { facultyCoordinatorName: regex }];
  }

  if (filters.fromDate || filters.toDate) {
    query.startTime = {};
    if (filters.fromDate) {
      const from = parseCollegeDateTime(filters.fromDate);
      if (!from) throw new ApiError(400, 'Invalid fromDate filter.');
      query.startTime.$gte = from;
    }
    if (filters.toDate) {
      const to = parseCollegeDateTime(filters.toDate);
      if (!to) throw new ApiError(400, 'Invalid toDate filter.');
      query.startTime.$lte = to;
    }
  }

  return query;
}

export async function getMonitoringOverview(filters = {}) {
  const now = new Date();
  const eventFilter = buildEventFilter(filters);

  const [events, clubs, venues] = await Promise.all([
    Event.find(eventFilter)
      .populate('clubId', 'name department facultyCoordinatorName status')
      .populate('venueId', 'name building capacity isActive')
      .sort({ startTime: -1 }),
    Club.find(filters.department ? { department: new RegExp(`^${escapeRegex(filters.department)}$`, 'i') } : {})
      .select('name department facultyCoordinatorName facultyCoordinatorEmail status')
      .sort({ name: 1 }),
    Venue.find().select('name building capacity isActive').sort({ name: 1 }),
  ]);

  const eventIds = events.map((e) => e._id);
  const totalRegistrations = eventIds.length
    ? await Registration.countDocuments({
        eventId: { $in: eventIds },
        status: REGISTRATION_STATUS.REGISTERED,
      })
    : 0;

  let upcomingEvents = 0;
  let ongoingEvents = 0;
  let completedEvents = 0;
  let cancelledEvents = 0;

  const clubMap = new Map();
  for (const club of clubs) {
    clubMap.set(club._id.toString(), {
      clubId: club._id,
      clubName: club.name,
      department: club.department,
      facultyCoordinatorName: club.facultyCoordinatorName,
      status: club.status,
      totalEvents: 0,
      confirmedEvents: 0,
      cancelledEvents: 0,
      totalParticipants: 0,
    });
  }

  const venueMap = new Map();
  for (const venue of venues) {
    venueMap.set(venue._id.toString(), {
      venueId: venue._id,
      venueName: venue.name,
      building: venue.building,
      capacity: venue.capacity,
      isActive: venue.isActive,
      confirmedEventsCount: 0,
      totalBookedMinutes: 0,
      totalBookedHours: 0,
      totalParticipants: 0,
    });
  }

  const deptMap = new Map();

  const eventWiseParticipants = events.map((ev) => {
    const isCancelled = ev.status === EVENT_STATUS.CANCELLED;
    if (isCancelled) {
      cancelledEvents += 1;
    } else if (ev.endTime < now) {
      completedEvents += 1;
    } else if (ev.startTime <= now && ev.endTime >= now) {
      ongoingEvents += 1;
    } else {
      upcomingEvents += 1;
    }

    const clubKey = ev.clubId?._id?.toString() || ev.clubId?.toString();
    if (clubKey && clubMap.has(clubKey)) {
      const cEntry = clubMap.get(clubKey);
      cEntry.totalEvents += 1;
      if (isCancelled) {
        cEntry.cancelledEvents += 1;
      } else {
        cEntry.confirmedEvents += 1;
        cEntry.totalParticipants += ev.registeredCount;
      }
    }

    const venueKey = ev.venueId?._id?.toString() || ev.venueId?.toString();
    if (venueKey && venueMap.has(venueKey) && !isCancelled) {
      const vEntry = venueMap.get(venueKey);
      const durationMin = Math.round((ev.endTime.getTime() - ev.startTime.getTime()) / 60000);
      vEntry.confirmedEventsCount += 1;
      vEntry.totalBookedMinutes += durationMin;
      vEntry.totalBookedHours = Number((vEntry.totalBookedMinutes / 60).toFixed(2));
      vEntry.totalParticipants += ev.registeredCount;
    }

    const deptKey = ev.department || 'General';
    if (!deptMap.has(deptKey)) {
      deptMap.set(deptKey, {
        department: deptKey,
        totalEvents: 0,
        confirmedEvents: 0,
        cancelledEvents: 0,
        totalParticipants: 0,
      });
    }
    const dEntry = deptMap.get(deptKey);
    dEntry.totalEvents += 1;
    if (isCancelled) {
      dEntry.cancelledEvents += 1;
    } else {
      dEntry.confirmedEvents += 1;
      dEntry.totalParticipants += ev.registeredCount;
    }

    const occupancyRate = ev.capacity > 0 ? Math.round((ev.registeredCount / ev.capacity) * 100) : 0;

    return {
      eventId: ev._id,
      title: ev.title,
      category: ev.category,
      department: ev.department,
      clubName: ev.clubId?.name || 'Unknown Club',
      venueName: ev.venueId?.name || 'Unknown Venue',
      facultyCoordinatorName: ev.facultyCoordinatorName,
      status: ev.status,
      capacity: ev.capacity,
      registeredCount: ev.registeredCount,
      occupancyRate,
      startTime: ev.startTime,
      endTime: ev.endTime,
      startTimeIST: formatCollegeDateTime(ev.startTime)?.display,
      endTimeIST: formatCollegeDateTime(ev.endTime)?.display,
    };
  });

  return {
    summary: {
      totalEvents: events.length,
      upcomingEvents,
      ongoingEvents,
      completedEvents,
      cancelledEvents,
      totalRegistrations,
      approvedClubsCount: clubs.filter((c) => c.status === CLUB_STATUS.APPROVED).length,
      activeVenuesCount: venues.filter((v) => v.isActive).length,
    },
    eventWiseParticipants,
    clubWiseStats: Array.from(clubMap.values()),
    venueUtilization: Array.from(venueMap.values()),
    departmentStats: Array.from(deptMap.values()),
  };
}

export async function getMonitoringEvents(filters = {}) {
  const eventFilter = buildEventFilter(filters);
  const events = await Event.find(eventFilter)
    .populate('clubId', 'name department facultyCoordinatorName status')
    .populate('venueId', 'name building capacity isActive')
    .sort({ startTime: -1 });

  return events.map((ev) => {
    const obj = ev.toObject();
    return {
      ...obj,
      startTimeIST: formatCollegeDateTime(obj.startTime)?.display,
      endTimeIST: formatCollegeDateTime(obj.endTime)?.display,
      occupancyRate: obj.capacity > 0 ? Math.round((obj.registeredCount / obj.capacity) * 100) : 0,
    };
  });
}

export async function getMonitoringClubs(filters = {}) {
  const overview = await getMonitoringOverview(filters);
  return overview.clubWiseStats;
}

export async function getMonitoringVenues(filters = {}) {
  const overview = await getMonitoringOverview(filters);
  return overview.venueUtilization;
}
