import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  CalendarCheck2,
  CalendarDays,
  Home,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react';
import { ROLE_LABELS, ROLES, isManagementViewer } from '../../constants/roles';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { NotificationBell } from './NotificationBell';

function navLinkClass({ isActive }) {
  return `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-[#FFF1F5] text-brand-600 border border-[#F8BBD0]'
      : 'text-[#716773] hover:bg-[#FFF1F5] hover:text-[#29212B]'
  }`;
}

export function TopNav() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/events', label: 'Events', icon: CalendarDays },
    { to: '/clubs', label: 'Clubs', icon: Building2 },
  ];

  if (isAuthenticated && user?.role === ROLES.STUDENT) {
    navItems.push({ to: '/my-registrations', label: 'My Registrations', icon: Ticket });
  }

  if (isAuthenticated && user?.role === ROLES.CLUB_ADMIN) {
    navItems.push({ to: '/club-workspace', label: 'Club Studio', icon: Sparkles });
  }

  if (isAuthenticated && user?.role === ROLES.MAIN_ADMIN) {
    navItems.push({ to: '/admin', label: 'Admin Console', icon: ShieldCheck });
  }

  if (isAuthenticated && isManagementViewer(user?.role)) {
    navItems.push({ to: '/management', label: 'Management', icon: BarChart3 });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#F3DCE7] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-card">
              <CalendarCheck2 className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-[#29212B]">EventEase</span>
              <span className="hidden sm:block text-[11px] font-medium text-[#716773]">
                Smart Campus Scheduling
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isAuthenticated && <NotificationBell />}

          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-2.5 rounded-xl border border-[#F3DCE7] bg-[#FFF1F5] px-3 py-1.5">
                  <UserCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
                  <div className="text-left">
                    <p className="text-xs font-semibold text-[#29212B] leading-tight">{user.name}</p>
                    <p className="text-[11px] text-[#716773] leading-tight">
                      {ROLE_LABELS[user.role] || user.role}
                    </p>
                  </div>
                  {user.usn && <Badge variant="brand">{user.usn}</Badge>}
                </div>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Link to="/register/student">
                  <Button variant="ghost" size="sm">
                    Student Sign Up
                  </Button>
                </Link>
                <Link to="/register/club">
                  <Button variant="outline" size="sm">
                    Register Club
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="primary" size="sm">
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Login
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#F3DCE7] text-[#29212B] hover:bg-[#FFF1F5] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#F3DCE7] bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              );
            })}
          </div>
          <div className="mt-3 border-t border-[#F3DCE7] pt-3">
            {isAuthenticated && user ? (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#29212B]">{user.name}</p>
                  <p className="text-xs text-[#716773]">{ROLE_LABELS[user.role] || user.role}</p>
                </div>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Logout
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Login
                  </Button>
                </Link>
                <Link to="/register/student" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Student Sign Up
                  </Button>
                </Link>
                <Link to="/register/club" onClick={() => setMobileOpen(false)}>
                  <Button variant="ghost" className="w-full">
                    Register Club
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
