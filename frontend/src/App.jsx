import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MANAGEMENT_ROLES, ROLES } from './constants/roles';
import { AuthProvider } from './context/AuthContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/auth/LoginPage';
import { StudentRegisterPage } from './pages/auth/StudentRegisterPage';
import { ClubRegisterPage } from './pages/auth/ClubRegisterPage';
import { DiscoverEventsPage } from './pages/student/DiscoverEventsPage';
import { EventDetailsPage } from './pages/student/EventDetailsPage';
import { ExploreClubsPage } from './pages/student/ExploreClubsPage';
import { MyRegistrationsPage } from './pages/student/MyRegistrationsPage';
import { ClubWorkspacePage } from './pages/club/ClubWorkspacePage';
import { AdminConsolePage } from './pages/admin/AdminConsolePage';
import { ManagementDashboardPage } from './pages/monitoring/ManagementDashboardPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register/student" element={<StudentRegisterPage />} />
        <Route path="/register/club" element={<ClubRegisterPage />} />

        <Route
          path="/events"
          element={
            <ProtectedRoute>
              <DiscoverEventsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:id"
          element={
            <ProtectedRoute>
              <EventDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/clubs"
          element={
            <ProtectedRoute>
              <ExploreClubsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-registrations"
          element={
            <ProtectedRoute allowedRoles={[ROLES.STUDENT]}>
              <MyRegistrationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/club-workspace"
          element={
            <ProtectedRoute allowedRoles={[ROLES.CLUB_ADMIN]}>
              <ClubWorkspacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={[ROLES.MAIN_ADMIN]}>
              <AdminConsolePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/management"
          element={
            <ProtectedRoute allowedRoles={MANAGEMENT_ROLES}>
              <ManagementDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
