export const ROLES = Object.freeze({
  MAIN_ADMIN: 'main_admin',
  CLUB_ADMIN: 'club_admin',
  STUDENT: 'student',
  PRINCIPAL: 'principal',
  DEAN: 'dean',
  HOD: 'hod',
  DHOD: 'dhod',
});

export const MANAGEMENT_ROLES = [
  ROLES.MAIN_ADMIN,
  ROLES.PRINCIPAL,
  ROLES.DEAN,
  ROLES.HOD,
  ROLES.DHOD,
];

export const ROLE_LABELS = {
  [ROLES.MAIN_ADMIN]: 'Main Admin',
  [ROLES.CLUB_ADMIN]: 'Club Coordinator',
  [ROLES.STUDENT]: 'Student',
  [ROLES.PRINCIPAL]: 'Principal',
  [ROLES.DEAN]: 'Dean',
  [ROLES.HOD]: 'HOD',
  [ROLES.DHOD]: 'DHOD',
};

export function isManagementViewer(role) {
  return MANAGEMENT_ROLES.includes(role);
}

export function getDefaultRouteForRole(role) {
  switch (role) {
    case ROLES.STUDENT:
      return '/events';
    case ROLES.CLUB_ADMIN:
      return '/club-workspace';
    case ROLES.MAIN_ADMIN:
      return '/admin';
    case ROLES.PRINCIPAL:
    case ROLES.DEAN:
    case ROLES.HOD:
    case ROLES.DHOD:
      return '/management';
    default:
      return '/';
  }
}
