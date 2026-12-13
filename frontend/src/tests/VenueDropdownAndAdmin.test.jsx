import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import {
  adminApi,
  authApi,
  clubsApi,
  eventsApi,
  notificationsApi,
  venuesApi,
} from '../api/endpoints';
import { TOKEN_STORAGE_KEY } from '../api/axios';

vi.mock('../api/endpoints', () => ({
  authApi: {
    login: vi.fn(),
    verifyUsn: vi.fn(),
    registerStudent: vi.fn(),
    registerClub: vi.fn(),
    getMe: vi.fn(),
  },
  notificationsApi: {
    list: vi.fn(),
    unreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  },
  clubsApi: {
    explore: vi.fn(),
    getById: vi.fn(),
    getMyClub: vi.fn(),
    updateMyClub: vi.fn(),
  },
  venuesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  eventsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    checkAvailability: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    cancel: vi.fn(),
  },
  registrationsApi: {
    register: vi.fn(),
    cancel: vi.fn(),
    listMy: vi.fn(),
    listEventParticipants: vi.fn(),
  },
  adminApi: {
    listClubs: vi.fn(),
    updateClubStatus: vi.fn(),
    listUsers: vi.fn(),
    createManagementUser: vi.fn(),
    updateUserStatus: vi.fn(),
    listStudentRecords: vi.fn(),
    createStudentRecord: vi.fn(),
    bulkCreateStudentRecords: vi.fn(),
    updateStudentRecord: vi.fn(),
    deleteStudentRecord: vi.fn(),
  },
  monitoringApi: {
    getOverview: vi.fn(),
    getEvents: vi.fn(),
    getClubs: vi.fn(),
    getVenues: vi.fn(),
  },
}));

const ALL_ELEVEN_VENUES = [
  { _id: 'v1', name: 'TAP Seminar Hall', category: 'Seminar Hall', building: 'TAP Block', capacity: 200, isActive: true },
  { _id: 'v2', name: 'ISE Seminar Hall', category: 'Seminar Hall', building: 'ISE Block', capacity: 150, isActive: true },
  { _id: 'v3', name: 'Sports Complex', category: 'Sports Complex', building: 'Campus Sports Arena', capacity: 500, isActive: true },
  { _id: 'v4', name: 'MBA Seminar Hall', category: 'Seminar Hall', building: 'Management Block', capacity: 150, isActive: true },
  { _id: 'v5', name: 'Mechanical Seminar Hall', category: 'Seminar Hall', building: 'Mechanical Block', capacity: 150, isActive: true },
  { _id: 'v6', name: 'M315', category: 'Laboratory', building: 'Main Block - 3rd Floor', capacity: 60, isActive: true },
  { _id: 'v7', name: 'M301', category: 'Laboratory', building: 'Main Block - 3rd Floor', capacity: 60, isActive: true },
  { _id: 'v8', name: 'M316', category: 'Laboratory', building: 'Main Block - 3rd Floor', capacity: 60, isActive: true },
  { _id: 'v9', name: 'M312', category: 'Laboratory', building: 'Main Block - 3rd Floor', capacity: 60, isActive: true },
  { _id: 'v10', name: 'M202', category: 'Classroom', building: 'Main Block - 2nd Floor', capacity: 80, isActive: true },
  { _id: 'v11', name: 'M201', category: 'Classroom', building: 'Main Block - 2nd Floor', capacity: 80, isActive: true },
];

const SAMPLE_VENUES = [
  ALL_ELEVEN_VENUES[0],
  ALL_ELEVEN_VENUES[5],
  {
    ...ALL_ELEVEN_VENUES[10],
    _id: 'v_inactive',
    isActive: false,
  },
];

function renderRoute(path) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Venue Management & EventFormModal Dropdown Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    notificationsApi.unreadCount.mockResolvedValue({ data: { unreadCount: 0 } });
    notificationsApi.list.mockResolvedValue({ data: { notifications: [], unreadCount: 0 } });
  });

  it('displays all configured venues with categories in Main Admin Venue Management and toggles active status', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-admin');
    authApi.getMe.mockResolvedValue({
      data: { user: { _id: 'a1', name: 'Admin', email: 'admin@college.edu', role: 'main_admin' } },
    });

    adminApi.listClubs.mockResolvedValue({ data: [] });
    venuesApi.list.mockResolvedValue({ data: ALL_ELEVEN_VENUES });
    venuesApi.update.mockResolvedValue({ data: { ...ALL_ELEVEN_VENUES[0], isActive: false } });
    adminApi.listStudentRecords.mockResolvedValue({ data: [] });
    adminApi.listUsers.mockResolvedValue({ data: [] });
    eventsApi.list.mockResolvedValue({ data: [] });

    renderRoute('/admin');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^venues$/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /^venues$/i }));

    for (const v of ALL_ELEVEN_VENUES) {
      expect(screen.getByRole('heading', { name: v.name })).toBeInTheDocument();
    }
    expect(screen.getAllByText('Seminar Hall').length).toBeGreaterThanOrEqual(5);
    expect(screen.getAllByText('Sports Complex').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Laboratory').length).toBeGreaterThanOrEqual(5);
    expect(screen.getAllByText('Classroom').length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText('Active')).toHaveLength(11);

    const deactivateButtons = screen.getAllByRole('button', { name: /deactivate/i });
    await user.click(deactivateButtons[0]);
    await waitFor(() => {
      expect(venuesApi.update).toHaveBeenCalledWith('v1', { isActive: false });
    });
  });

  it('loads active venues in EventFormModal, hides inactive venues, and submits with selected venue ID', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-club');
    authApi.getMe.mockResolvedValue({
      data: {
        user: { _id: 'u1', name: 'Coord', email: 'coord@college.edu', role: 'club_admin', clubId: 'c1' },
        club: { _id: 'c1', name: 'AI Society', department: 'CSE', status: 'approved' },
      },
    });
    clubsApi.getMyClub.mockResolvedValue({
      data: {
        _id: 'c1',
        name: 'AI Society',
        department: 'CSE',
        description: 'AI Club',
        facultyCoordinatorName: 'Dr. Iyer',
        facultyCoordinatorEmail: 'iyer@college.edu',
        status: 'approved',
      },
    });
    venuesApi.list.mockResolvedValue({ data: SAMPLE_VENUES });
    eventsApi.list.mockResolvedValue({ data: [] });
    eventsApi.create.mockResolvedValue({ data: { _id: 'ev_new' } });

    renderRoute('/club-workspace');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /create event/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /create event/i }));

    const venueSelect = await screen.findByLabelText(/^venue$/i);
    await waitFor(() => {
      expect(venueSelect.querySelectorAll('option').length).toBe(3); // placeholder + 2 active
    });

    const optionTexts = Array.from(venueSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(optionTexts.some((t) => t.includes('TAP Seminar Hall'))).toBe(true);
    expect(optionTexts.some((t) => t.includes('M315'))).toBe(true);
    expect(optionTexts.some((t) => t.includes('M201'))).toBe(false);

    await user.selectOptions(venueSelect, 'v6');
    await user.type(screen.getByLabelText(/event title/i), 'Lab Workshop');
    await user.type(screen.getByLabelText(/^description$/i), 'Hands-on session in M315 laboratory.');
    fireEvent.change(screen.getByLabelText(/start time \(ist\)/i), {
      target: { value: '2026-12-22T10:00' },
    });
    fireEvent.change(screen.getByLabelText(/end time \(ist\)/i), {
      target: { value: '2026-12-22T12:00' },
    });

    await user.click(screen.getByRole('button', { name: /confirm & publish event/i }));

    await waitFor(() => {
      expect(eventsApi.create).toHaveBeenCalled();
    });
    const sentFormData = eventsApi.create.mock.calls[0][0];
    expect(sentFormData.get('venueId')).toBe('v6');
  });

  it('shows helpful message when no active venues exist and displays error on API failure', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-club');
    authApi.getMe.mockResolvedValue({
      data: {
        user: { _id: 'u1', name: 'Coord', email: 'coord@college.edu', role: 'club_admin', clubId: 'c1' },
        club: { _id: 'c1', name: 'AI Society', department: 'CSE', status: 'approved' },
      },
    });
    clubsApi.getMyClub.mockResolvedValue({
      data: {
        _id: 'c1',
        name: 'AI Society',
        department: 'CSE',
        description: 'AI Club',
        facultyCoordinatorName: 'Dr. Iyer',
        facultyCoordinatorEmail: 'iyer@college.edu',
        status: 'approved',
      },
    });
    eventsApi.list.mockResolvedValue({ data: [] });

    // Empty venues scenario
    venuesApi.list.mockResolvedValue({ data: [] });
    renderRoute('/club-workspace');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /create event/i })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/no active venues available\. please contact the main admin\./i)
      ).toBeInTheDocument();
    });

    // API failure scenario
    venuesApi.list.mockRejectedValueOnce({
      response: { data: { message: 'Unable to reach venue service.' } },
    });
    await user.click(screen.getByRole('button', { name: /close modal/i }));
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(screen.getByText(/unable to reach venue service\./i)).toBeInTheDocument();
    });
  });
});
