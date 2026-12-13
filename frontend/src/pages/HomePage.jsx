import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { getDefaultRouteForRole } from '../constants/roles';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';

const HIGHLIGHTS = [
  {
    icon: CalendarClock,
    title: 'Smart Venue Scheduling',
    description:
      'Simultaneous events run cleanly across different venues while enforcing a 15-minute preparation buffer per venue.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Student Access',
    description:
      'Students verify their authorized USN against the college directory and register with a dedicated EventEase password.',
  },
  {
    icon: Building2,
    title: 'Explore Clubs & Events',
    description:
      'Browse approved college clubs, inspect faculty coordinators, and participate in events without membership lock-in.',
  },
  {
    icon: Users,
    title: 'Executive Monitoring',
    description:
      'Principal, Dean, HOD, and DHOD accounts monitor college-wide events, venues, and participation with live analytics.',
  },
];

export function HomePage() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-[#F3DCE7] bg-gradient-to-br from-white via-[#FFF1F5] to-[#F8BBD0]/35 px-6 py-10 sm:px-10 sm:py-14 shadow-card">
        <div className="max-w-3xl">
          <Badge variant="brand">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            College-Wide Scheduling &amp; Venue Platform
          </Badge>
          <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-[#29212B]">
            Organize, discover, and monitor campus events without venue clashes.
          </h1>
          <p className="mt-4 text-base text-[#716773] leading-relaxed">
            EventEase brings students, club coordinators, administrators, and college management
            onto one unified platform—with automatic conflict detection, 15-minute venue preparation
            buffers, and real-time in-app notifications.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {isAuthenticated && user ? (
              <Link to={getDefaultRouteForRole(user.role)}>
                <Button size="lg">
                  Open My Workspace
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/register/student">
                  <Button size="lg">
                    Student Sign Up (Verify USN)
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/register/club">
                  <Button variant="outline" size="lg">
                    Register a Club
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="ghost" size="lg">
                    Sign In
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="h-full bg-[#FFF1F5]/70 border-[#F3DCE7] hover:border-[#F8BBD0] transition-colors">
              <CardContent className="p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FCE7F3] text-brand-600">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-[#29212B]">{item.title}</h2>
                <p className="mt-2 text-sm text-[#716773] leading-relaxed">{item.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="rounded-2xl border border-[#F8BBD0] bg-[#FFF1F5] px-6 py-6 text-[#29212B] shadow-card sm:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EC4899]" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-[#29212B]">Strict Role-Based Security</h3>
              <p className="mt-0.5 text-xs text-[#716773]">
                Main Admin and Management (Principal, Dean, HOD, DHOD) accounts are provisioned
                securely by administration—never via public sign-up.
              </p>
            </div>
          </div>
          <Link to="/login" className="shrink-0">
            <Button variant="primary" size="sm">
              Go to Login
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}
