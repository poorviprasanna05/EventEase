export const ROLES = Object.freeze({
  MAIN_ADMIN: 'main_admin',
  CLUB_ADMIN: 'club_admin',
  STUDENT: 'student',
  PRINCIPAL: 'principal',
  DEAN: 'dean',
  HOD: 'hod',
  DHOD: 'dhod',
});

export const ALL_ROLES = Object.values(ROLES);

export const MANAGEMENT_ROLES = Object.freeze([
  ROLES.PRINCIPAL,
  ROLES.DEAN,
  ROLES.HOD,
  ROLES.DHOD,
]);

export const CLUB_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  DEACTIVATED: 'deactivated',
});

export const EVENT_STATUS = Object.freeze({
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
});

export const REGISTRATION_STATUS = Object.freeze({
  REGISTERED: 'registered',
  CANCELLED: 'cancelled',
});

export const NOTIFICATION_TYPES = Object.freeze({
  REGISTRATION_CONFIRMED: 'registration_confirmed',
  REGISTRATION_CANCELLED: 'registration_cancelled',
  EVENT_UPDATED: 'event_updated',
  EVENT_CANCELLED: 'event_cancelled',
  CLUB_APPROVED: 'club_approved',
  CLUB_REJECTED: 'club_rejected',
  CLUB_DEACTIVATED: 'club_deactivated',
});

export const VENUE_CATEGORIES = Object.freeze([
  'Seminar Hall',
  'Sports Complex',
  'Laboratory',
  'Classroom',
]);

export const VENUE_BUFFER_MINUTES = 15;
export const MAX_CONCURRENT_EVENTS = 2;
export const COLLEGE_TIMEZONE = 'Asia/Kolkata';
export const BCRYPT_SALT_ROUNDS = 12;
