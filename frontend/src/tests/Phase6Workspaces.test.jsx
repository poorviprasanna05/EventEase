import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import {
  adminApi,
  authApi,
  clubsApi,
  eventsApi,
  monitoringApi,
  notificationsApi,
  registrationsApi,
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

function renderRoute(path) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Phase 6: Full Role-Based Frontend Workspaces & Permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    notificationsApi.unreadCount.mockResolvedValue({ data: { unreadCount: 0 } });
    notificationsApi.list.mockResolvedValue({ data: { notifications: [], unreadCount: 0 } });
  });

  it('Student workspace: discovers events, registers, cancels in My Registrations, and explores clubs read-only without join buttons', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-student');
    authApi.getMe.mockResolvedValue({
      data: {
        user: { _id: 's1', name: 'Aarav', email: 'aarav@college.edu', role: 'student', usn: '1MS23CS001' },
      },
    });

    const sampleEvent = {
      _id: 'ev1',
      title: 'AI Systems Hackathon',
      description: '24-hour coding event on campus.',
      category: 'Technical',
      department: 'CSE',
      clubId: { _id: 'c1', name: 'AI Society' },
      venueId: { _id: 'v1', name: 'Main Auditorium', building: 'Block A', capacity: 200 },
      startTime: '2026-12-20T04:30:00.000Z',
      endTime: '2026-12-20T06:30:00.000Z',
      startTimeIST: '20 Dec 2026, 10:00 AM IST',
      capacity: 100,
      registeredCount: 12,
      status: 'confirmed',
    };

    eventsApi.list.mockResolvedValue({ data: [sampleEvent] });
    venuesApi.list.mockResolvedValue({ data: [{ _id: 'v1', name: 'Main Auditorium', building: 'Block A', capacity: 200 }] });
    registrationsApi.listMy.mockResolvedValue({ data: [] });
    registrationsApi.register.mockResolvedValue({ data: { registeredCount: 13 } });

    renderRoute('/events');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'AI Systems Hackathon' })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^register$/i }));
    await waitFor(() => {
      expect(registrationsApi.register).toHaveBeenCalledWith('ev1');
      expect(screen.getByText(/successfully registered/i)).toBeInTheDocument();
    });

    // Explore Clubs (Read-Only, no Join button)
    cleanup();
    clubsApi.explore.mockResolvedValue({
      data: [
        {
          _id: 'c1',
          name: 'AI Society',
          department: 'CSE',
          description: 'Machine learning workshops and research talks.',
          facultyCoordinatorName: 'Dr. Iyer',
          facultyCoordinatorEmail: 'iyer@college.edu',
          status: 'approved',
        },
      ],
    });
    renderRoute('/clubs');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'AI Society' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /join/i })).not.toBeInTheDocument();

    // Student My Registrations & cancellation
    cleanup();
    registrationsApi.listMy.mockResolvedValue({
      data: [
        {
          _id: 'reg1',
          status: 'registered',
          eventId: sampleEvent,
        },
      ],
    });
    registrationsApi.cancel.mockResolvedValue({ data: { registeredCount: 12 } });
    renderRoute('/my-registrations');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'AI Systems Hackathon' })).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /cancel seat/i }));
    await waitFor(() => {
      expect(registrationsApi.cancel).toHaveBeenCalledWith('ev1');
      expect(screen.getByText(/registration cancelled successfully/i)).toBeInTheDocument();
    });

    // Student blocked from Main Admin & Club Studio
    cleanup();
    renderRoute('/admin');
    await waitFor(() => {
      expect(screen.getByText('Access Restricted')).toBeInTheDocument();
    });
  });

  it('Club Coordinator Studio: checks slot availability, applies earliest suggested slot on conflict, and edits club profile', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-club');
    authApi.getMe.mockResolvedValue({
      data: {
        user: { _id: 'u2', name: 'Kiran', email: 'kiran@college.edu', role: 'club_admin', clubId: 'c1' },
        club: { _id: 'c1', name: 'Robotics Club', department: 'ECE', status: 'approved' },
      },
    });

    clubsApi.getMyClub.mockResolvedValue({
      data: {
        _id: 'c1',
        name: 'Robotics Club',
        department: 'ECE',
        description: 'Autonomous robotics & drones.',
        contactEmail: 'robotics@college.edu',
        facultyCoordinatorName: 'Dr. Rao',
        facultyCoordinatorEmail: 'rao@college.edu',
        status: 'approved',
      },
    });
    venuesApi.list.mockResolvedValue({
      data: [{ _id: 'v1', name: 'Main Auditorium', building: 'Block A', capacity: 250, isActive: true }],
    });
    eventsApi.list.mockResolvedValue({ data: [] });
    eventsApi.checkAvailability.mockResolvedValue({
      data: {
        available: false,
        reason: 'Venue requires a 15-minute preparation buffer.',
        conflictingEvent: {
          title: 'Morning Talk',
          startTimeIST: '22 Dec 2026, 10:00 AM IST',
          endTimeIST: '22 Dec 2026, 12:00 PM IST',
        },
        suggestedSlot: {
          startTime: '2026-12-22T06:45:00.000Z',
          endTime: '2026-12-22T07:45:00.000Z',
          startTimeIST: '22 Dec 2026, 12:15 PM IST',
          endTimeIST: '22 Dec 2026, 01:15 PM IST',
        },
      },
    });
    clubsApi.updateMyClub.mockResolvedValue({ data: {} });

    renderRoute('/club-workspace');

    await waitFor(() => {
      expect(screen.getByText('Robotics Club')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /create event/i }));
    await waitFor(() => {
      expect(screen.getByText(/create & confirm event/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/start time \(ist\)/i), {
      target: { value: '2026-12-22T12:00' },
    });
    fireEvent.change(screen.getByLabelText(/end time \(ist\)/i), {
      target: { value: '2026-12-22T13:00' },
    });
    await user.click(screen.getByRole('button', { name: /check availability/i }));

    await waitFor(() => {
      expect(screen.getByText(/scheduling conflict detected/i)).toBeInTheDocument();
      expect(screen.getByText(/12:15 PM IST/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /apply suggested slot/i }));
    expect(screen.getByLabelText(/start time \(ist\)/i)).toHaveValue('2026-12-22T12:15');
    expect(screen.getByLabelText(/end time \(ist\)/i)).toHaveValue('2026-12-22T13:15');

    // Test global max-2 capacity rejection on submit when no alternative slot is available
    eventsApi.create.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          code: 'MAX_CONCURRENT_EVENTS_REACHED',
          message:
            'Maximum event capacity reached! Two events are already scheduled during this time slot. Please select another time slot.',
          details: {
            conflictingEvents: [
              { id: 'e1', title: 'Event A', venue: 'Auditorium', startTimeIST: '10:00 AM IST', endTimeIST: '12:00 PM IST' },
              { id: 'e2', title: 'Event B', venue: 'Seminar Hall', startTimeIST: '10:00 AM IST', endTimeIST: '12:00 PM IST' },
            ],
            suggestedSlot: null,
            noSlotMessage:
              'No suitable time slot is currently available. Please try another date or time.',
          },
        },
      },
    });

    await user.type(screen.getByLabelText(/event title/i), 'Event C');
    await user.type(screen.getByLabelText(/^description$/i), 'Third concurrent event attempt on campus.');
    await user.click(screen.getByRole('button', { name: /confirm & publish event/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/maximum event capacity reached! two events are already scheduled/i)
      ).toBeInTheDocument();
      expect(
        screen.getByText(/no suitable time slot is currently available/i)
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /close modal/i }));
    await user.click(screen.getByRole('button', { name: /club profile/i }));

    await waitFor(() => {
      expect(screen.getByText(/manage club information/i)).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /save club profile/i }));
    await waitFor(() => {
      expect(clubsApi.updateMyClub).toHaveBeenCalled();
    });
  });

  it('Main Admin Console: approves pending clubs and provisions Management accounts', async () => {
    const user = userEvent.setup();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-admin');
    authApi.getMe.mockResolvedValue({
      data: { user: { _id: 'a1', name: 'Chief Admin', email: 'admin@college.edu', role: 'main_admin' } },
    });

    adminApi.listClubs.mockResolvedValue({
      data: [
        {
          _id: 'c_pending',
          name: 'CyberSec Club',
          department: 'CSE',
          description: 'Ethical hacking and CTF club.',
          facultyCoordinatorName: 'Dr. Sen',
          adminUserId: { name: 'Rohan', email: 'rohan@college.edu' },
          status: 'pending',
        },
      ],
    });
    venuesApi.list.mockResolvedValue({ data: [] });
    adminApi.listStudentRecords.mockResolvedValue({ data: [] });
    adminApi.listUsers.mockResolvedValue({ data: [] });
    eventsApi.list.mockResolvedValue({ data: [] });
    adminApi.updateClubStatus.mockResolvedValue({ data: { _id: 'c_pending', status: 'approved' } });

    renderRoute('/admin');

    await waitFor(() => {
      expect(screen.getByText('CyberSec Club')).toBeInTheDocument();
      expect(screen.getByText('Maximum Concurrent Events: 2')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^approve$/i }));
    await waitFor(() => {
      expect(adminApi.updateClubStatus).toHaveBeenCalledWith('c_pending', { status: 'approved' });
    });

    // Provision a Management user (HOD)
    adminApi.createManagementUser.mockResolvedValue({ data: { _id: 'h_new', role: 'hod' } });
    await user.click(screen.getByRole('button', { name: /users & management/i }));
    await user.click(screen.getByRole('button', { name: /provision management user/i }));
    await user.type(screen.getByLabelText(/^full name$/i), 'Dr. Verma');
    await user.type(screen.getByLabelText(/^email$/i), 'hod.ise@college.edu');
    await user.type(screen.getByLabelText(/initial password/i), 'HodPass@2026!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(adminApi.createManagementUser).toHaveBeenCalled();
    });
  });

  it('Management Monitoring Dashboard: renders live analytics and remains strictly read-only for HOD/Principal', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-hod');
    authApi.getMe.mockResolvedValue({
      data: { user: { _id: 'h1', name: 'CSE HOD', email: 'hod@college.edu', role: 'hod', department: 'CSE' } },
    });

    clubsApi.explore.mockResolvedValue({ data: [] });
    venuesApi.list.mockResolvedValue({ data: [] });
    monitoringApi.getOverview.mockResolvedValue({
      data: {
        summary: {
          totalEvents: 4,
          upcomingEvents: 2,
          ongoingEvents: 0,
          completedEvents: 1,
          cancelledEvents: 1,
          totalRegistrations: 85,
          approvedClubsCount: 3,
          activeVenuesCount: 2,
        },
        clubWiseStats: [
          {
            clubId: 'c1',
            clubName: 'AI Society',
            department: 'CSE',
            facultyCoordinatorName: 'Dr. Iyer',
            confirmedEvents: 3,
            totalParticipants: 85,
          },
        ],
        venueUtilization: [
          {
            venueId: 'v1',
            venueName: 'Main Auditorium',
            building: 'Block A',
            capacity: 250,
            confirmedEventsCount: 3,
            totalBookedHours: 7.5,
          },
        ],
      },
    });
    monitoringApi.getEvents.mockResolvedValue({
      data: [
        {
          _id: 'ev1',
          title: 'Cloud Security Summit',
          department: 'CSE',
          clubId: { name: 'AI Society' },
          venueId: { name: 'Main Auditorium' },
          facultyCoordinatorName: 'Dr. Iyer',
          startTimeIST: '28 Dec 2026, 10:00 AM IST',
          registeredCount: 85,
          capacity: 150,
          occupancyRate: 57,
          status: 'confirmed',
        },
      ],
    });

    renderRoute('/management');

    await waitFor(() => {
      expect(screen.getByText('Management Monitoring Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Cloud Security Summit')).toBeInTheDocument();
      expect(screen.getAllByText('85').length).toBeGreaterThanOrEqual(1);
    });

    // Strictly read-only: no Create Event / Edit / Cancel / Approve buttons
    expect(screen.queryByRole('button', { name: /create event/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });
});
