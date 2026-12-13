import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import {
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
  eventsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    checkAvailability: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    cancel: vi.fn(),
  },
  venuesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  registrationsApi: {
    register: vi.fn(),
    cancel: vi.fn(),
    listMy: vi.fn(),
    listEventParticipants: vi.fn(),
  },
  clubsApi: {
    explore: vi.fn(),
    getById: vi.fn(),
    getMyClub: vi.fn(),
    updateMyClub: vi.fn(),
  },
  monitoringApi: {
    getOverview: vi.fn(),
    getEvents: vi.fn(),
    getClubs: vi.fn(),
    getVenues: vi.fn(),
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
}));

function renderWithRouter(initialEntries = ['/']) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('Phase 5: Frontend Foundation, Design System, Auth UI & Protected Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    notificationsApi.unreadCount.mockResolvedValue({ data: { unreadCount: 0 } });
    notificationsApi.list.mockResolvedValue({
      data: { notifications: [], unreadCount: 0 },
    });
    eventsApi.list.mockResolvedValue({ data: [] });
    venuesApi.list.mockResolvedValue({ data: [] });
    registrationsApi.listMy.mockResolvedValue({ data: [] });
    clubsApi.explore.mockResolvedValue({ data: [] });
    monitoringApi.getOverview.mockResolvedValue({
      data: {
        summary: {
          totalEvents: 0,
          upcomingEvents: 0,
          ongoingEvents: 0,
          completedEvents: 0,
          cancelledEvents: 0,
          totalRegistrations: 0,
          approvedClubsCount: 0,
          activeVenuesCount: 0,
        },
        clubWiseStats: [],
        venueUtilization: [],
      },
    });
    monitoringApi.getEvents.mockResolvedValue({ data: [] });
  });

  it('renders Home page and Top Navigation without any public Main Admin registration link', () => {
    renderWithRouter(['/']);

    expect(
      screen.getByText(/organize, discover, and monitor campus events/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Home$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Events$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Clubs$/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Management$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/register main admin/i)).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    renderWithRouter(['/events']);

    await waitFor(() => {
      expect(screen.getByText(/sign in to eventease/i)).toBeInTheDocument();
    });
  });

  it('signs in a student, displays notification badge, hides Management link, and blocks /management', async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValue({
      data: {
        token: 'jwt-student-token',
        user: {
          _id: 'u1',
          name: 'Aarav Sharma',
          email: 'aarav@college.edu',
          role: 'student',
          usn: '1MS23CS001',
        },
        club: null,
      },
    });
    notificationsApi.unreadCount.mockResolvedValue({ data: { unreadCount: 3 } });

    renderWithRouter(['/login']);

    await user.type(screen.getByLabelText(/email address/i), 'aarav@college.edu');
    await user.type(screen.getByLabelText(/^password$/i), 'Student@2026!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText(/discover campus events/i)).toBeInTheDocument();
    });

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-student-token');
    expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
    expect(screen.getByTestId('unread-badge')).toHaveTextContent('3');
    expect(screen.getByRole('link', { name: /my registrations/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Management$/i })).not.toBeInTheDocument();

    // Logout works cleanly
    await user.click(screen.getByRole('button', { name: /logout/i }));
    await waitFor(() => {
      expect(screen.getByText(/sign in to eventease/i)).toBeInTheDocument();
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  it('shows Management link and grants /management access to Principal role, while blocking students', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-principal-token');
    authApi.getMe.mockResolvedValue({
      data: {
        user: {
          _id: 'p1',
          name: 'Dr. Anand',
          email: 'principal@college.edu',
          role: 'principal',
        },
        club: null,
      },
    });

    renderWithRouter(['/management']);

    await waitFor(() => {
      expect(screen.getByText('Management Monitoring Dashboard')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /^Management$/i })).toBeInTheDocument();

    // Now test student role hitting /management -> Access Restricted
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-student-token');
    authApi.getMe.mockResolvedValue({
      data: {
        user: {
          _id: 's1',
          name: 'Sneha',
          email: 'sneha@college.edu',
          role: 'student',
        },
        club: null,
      },
    });

    renderWithRouter(['/management']);

    await waitFor(() => {
      expect(screen.getByText('Access Restricted')).toBeInTheDocument();
    });
  });

  it('handles 2-step Student USN verification and registration flow', async () => {
    const user = userEvent.setup();
    authApi.verifyUsn.mockResolvedValue({
      data: {
        usn: '1MS23CS001',
        fullName: 'Aarav Sharma',
        department: 'CSE',
        semester: 5,
      },
    });
    authApi.registerStudent.mockResolvedValue({
      data: {
        token: 'jwt-new-student',
        user: {
          _id: 's99',
          name: 'Aarav Sharma',
          email: 'aarav@college.edu',
          role: 'student',
          usn: '1MS23CS001',
        },
      },
    });

    renderWithRouter(['/register/student']);

    await user.type(screen.getByLabelText(/university seat number/i), '1MS23CS001');
    await user.click(screen.getByRole('button', { name: /verify usn/i }));

    await waitFor(() => {
      expect(screen.getByText(/usn verified/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/email address/i), 'aarav@college.edu');
    await user.type(screen.getByLabelText(/^eventease password$/i), 'Student@2026!');
    await user.type(screen.getByLabelText(/confirm password/i), 'Student@2026!');
    await user.click(screen.getByRole('button', { name: /create student account/i }));

    await waitFor(() => {
      expect(screen.getByText(/discover campus events/i)).toBeInTheDocument();
    });
  });

  it('submits Club Coordinator registration and shows pending Main Admin approval confirmation', async () => {
    const user = userEvent.setup();
    authApi.registerClub.mockResolvedValue({
      data: {
        club: { _id: 'c1', name: 'Robotics Society', status: 'pending' },
      },
    });

    renderWithRouter(['/register/club']);

    await user.type(screen.getByLabelText(/^club name$/i), 'Robotics Society');
    await user.type(screen.getByLabelText(/^department$/i), 'ECE');
    await user.type(
      screen.getByLabelText(/club description/i),
      'Autonomous robotics and embedded engineering projects.'
    );
    await user.type(screen.getByLabelText(/faculty coordinator name/i), 'Dr. Rao');
    await user.type(screen.getByLabelText(/faculty coordinator email/i), 'rao@college.edu');
    await user.type(screen.getByLabelText(/^coordinator name$/i), 'Kiran Patel');
    await user.type(screen.getByLabelText(/^coordinator email$/i), 'kiran@college.edu');
    await user.type(screen.getByLabelText(/^password$/i), 'ClubCoord@2026!');

    await user.click(screen.getByRole('button', { name: /submit club for approval/i }));

    await waitFor(() => {
      expect(screen.getByText(/club registration submitted/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/pending approval from the main admin/i)).toBeInTheDocument();
  });
});
