import { apiClient } from './axios';

export const authApi = {
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data),
  verifyUsn: (usn) => apiClient.post('/auth/student/verify-usn', { usn }).then((r) => r.data),
  registerStudent: (payload) =>
    apiClient.post('/auth/student/register', payload).then((r) => r.data),
  registerClub: (payload) =>
    apiClient.post('/auth/club/register', payload).then((r) => r.data),
  getMe: () => apiClient.get('/auth/me').then((r) => r.data),
};

export const notificationsApi = {
  list: (params) => apiClient.get('/notifications', { params }).then((r) => r.data),
  unreadCount: () => apiClient.get('/notifications/unread-count').then((r) => r.data),
  markRead: (id) => apiClient.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => apiClient.patch('/notifications/read-all').then((r) => r.data),
};

export const clubsApi = {
  explore: (params) => apiClient.get('/clubs', { params }).then((r) => r.data),
  getById: (id) => apiClient.get(`/clubs/${id}`).then((r) => r.data),
  getMyClub: () => apiClient.get('/clubs/my').then((r) => r.data),
  updateMyClub: (payload) => apiClient.patch('/clubs/my', payload).then((r) => r.data),
};

export const venuesApi = {
  list: (params) => apiClient.get('/venues', { params }).then((r) => r.data),
  create: (payload) => apiClient.post('/venues', payload).then((r) => r.data),
  update: (id, payload) => apiClient.patch(`/venues/${id}`, payload).then((r) => r.data),
};

export const eventsApi = {
  list: (params) => apiClient.get('/events', { params }).then((r) => r.data),
  getById: (id) => apiClient.get(`/events/${id}`).then((r) => r.data),
  checkAvailability: (params) =>
    apiClient.get('/events/check-availability', { params }).then((r) => r.data),
  create: (payload) => apiClient.post('/events', payload).then((r) => r.data),
  update: (id, payload) => apiClient.patch(`/events/${id}`, payload).then((r) => r.data),
  cancel: (id, reason) => apiClient.patch(`/events/${id}/cancel`, { reason }).then((r) => r.data),
};

export const registrationsApi = {
  register: (eventId) => apiClient.post(`/registrations/${eventId}`).then((r) => r.data),
  cancel: (eventId) => apiClient.patch(`/registrations/${eventId}/cancel`).then((r) => r.data),
  listMy: (params) => apiClient.get('/registrations/my', { params }).then((r) => r.data),
  listEventParticipants: (eventId) =>
    apiClient.get(`/registrations/event/${eventId}`).then((r) => r.data),
};

export const adminApi = {
  listClubs: (params) => apiClient.get('/admin/clubs', { params }).then((r) => r.data),
  updateClubStatus: (id, payload) =>
    apiClient.patch(`/admin/clubs/${id}/status`, payload).then((r) => r.data),
  listUsers: (params) => apiClient.get('/admin/users', { params }).then((r) => r.data),
  createManagementUser: (payload) =>
    apiClient.post('/admin/users/management', payload).then((r) => r.data),
  updateUserStatus: (id, isActive) =>
    apiClient.patch(`/admin/users/${id}/status`, { isActive }).then((r) => r.data),
  listStudentRecords: (params) =>
    apiClient.get('/admin/student-records', { params }).then((r) => r.data),
  createStudentRecord: (payload) =>
    apiClient.post('/admin/student-records', payload).then((r) => r.data),
  bulkCreateStudentRecords: (records) =>
    apiClient.post('/admin/student-records/bulk', { records }).then((r) => r.data),
  updateStudentRecord: (id, payload) =>
    apiClient.patch(`/admin/student-records/${id}`, payload).then((r) => r.data),
  deleteStudentRecord: (id) =>
    apiClient.delete(`/admin/student-records/${id}`).then((r) => r.data),
};

export const monitoringApi = {
  getOverview: (params) => apiClient.get('/monitoring/overview', { params }).then((r) => r.data),
  getEvents: (params) => apiClient.get('/monitoring/events', { params }).then((r) => r.data),
  getClubs: (params) => apiClient.get('/monitoring/clubs', { params }).then((r) => r.data),
  getVenues: (params) => apiClient.get('/monitoring/venues', { params }).then((r) => r.data),
};
