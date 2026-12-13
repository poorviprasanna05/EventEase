import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  CalendarCheck,
  CalendarClock,
  Eye,
  MapPin,
  Search,
  Ticket,
  XCircle,
} from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { clubsApi, monitoringApi, venuesApi } from '../../api/endpoints';
import { formatISTDateTime } from '../../utils/date';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Select } from '../../components/ui/Select';

export function ManagementDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [events, setEvents] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    q: '',
    department: '',
    clubId: '',
    venueId: '',
    coordinator: '',
    status: '',
    fromDate: '',
    toDate: '',
  });

  const loadReferenceLists = useCallback(async () => {
    try {
      const [clubsRes, venuesRes] = await Promise.all([
        clubsApi.explore(),
        venuesApi.list(),
      ]);
      setClubs(clubsRes.data || []);
      setVenues(venuesRes.data || []);
    } catch {
      // Non-blocking reference dropdowns
    }
  }, []);

  const loadMonitoringData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const cleanFilters = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '')
      );
      const [overviewRes, eventsRes] = await Promise.all([
        monitoringApi.getOverview(cleanFilters),
        monitoringApi.getEvents(cleanFilters),
      ]);
      setOverview(overviewRes.data);
      setEvents(eventsRes.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load monitoring dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadReferenceLists();
  }, [loadReferenceLists]);

  useEffect(() => {
    loadMonitoringData();
  }, [loadMonitoringData]);

  const summary = overview?.summary || {
    totalEvents: 0,
    upcomingEvents: 0,
    ongoingEvents: 0,
    completedEvents: 0,
    cancelledEvents: 0,
    totalRegistrations: 0,
    approvedClubsCount: 0,
    activeVenuesCount: 0,
  };

  const kpis = [
    { label: 'Total Events', value: summary.totalEvents, icon: CalendarCheck, tone: 'text-brand-600 bg-brand-50' },
    { label: 'Upcoming Events', value: summary.upcomingEvents, icon: CalendarClock, tone: 'text-emerald-600 bg-emerald-50' },
    { label: 'Completed Events', value: summary.completedEvents, icon: CalendarCheck, tone: 'text-slate-700 bg-slate-100' },
    { label: 'Cancelled Events', value: summary.cancelledEvents, icon: XCircle, tone: 'text-rose-600 bg-rose-50' },
    { label: 'Total Registrations', value: summary.totalRegistrations, icon: Ticket, tone: 'text-indigo-600 bg-indigo-50' },
    { label: 'Approved Clubs', value: summary.approvedClubsCount, icon: Building2, tone: 'text-amber-700 bg-amber-50' },
    { label: 'Active Venues', value: summary.activeVenuesCount, icon: MapPin, tone: 'text-cyan-700 bg-cyan-50' },
  ];

  const clubChartData = (overview?.clubWiseStats || []).slice(0, 8).map((c) => ({
    name: c.clubName.length > 16 ? `${c.clubName.slice(0, 14)}..` : c.clubName,
    events: c.confirmedEvents,
    participants: c.totalParticipants,
  }));

  const venueChartData = (overview?.venueUtilization || []).slice(0, 8).map((v) => ({
    name: v.venueName.length > 16 ? `${v.venueName.slice(0, 14)}..` : v.venueName,
    bookedHours: v.totalBookedHours,
    events: v.confirmedEventsCount,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Management Monitoring Dashboard
            </h1>
            <Badge variant="neutral">
              <Eye className="h-3 w-3" aria-hidden="true" />
              Read-Only Access
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            College-wide oversight of events, clubs, faculty coordinators, venues, and live
            student participation.
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              placeholder="Search event title or coordinator..."
              icon={Search}
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            />
            <Input
              placeholder="Department (e.g. CSE)"
              value={filters.department}
              onChange={(e) => setFilters((f) => ({ ...f, department: e.target.value }))}
            />
            <Select
              placeholder="All Clubs"
              value={filters.clubId}
              onChange={(e) => setFilters((f) => ({ ...f, clubId: e.target.value }))}
              options={clubs.map((c) => ({ value: c._id, label: c.name }))}
            />
            <Select
              placeholder="All Venues"
              value={filters.venueId}
              onChange={(e) => setFilters((f) => ({ ...f, venueId: e.target.value }))}
              options={venues.map((v) => ({ value: v._id, label: v.name }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
            <Input
              label="Faculty Coordinator"
              placeholder="Coordinator name"
              value={filters.coordinator}
              onChange={(e) => setFilters((f) => ({ ...f, coordinator: e.target.value }))}
            />
            <Select
              label="Event Status"
              placeholder="All Statuses"
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              options={[
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
            <Input
              label="From Date (IST)"
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
            />
            <Input
              label="To Date (IST)"
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
            />
            <Button
              variant="outline"
              onClick={() =>
                setFilters({
                  q: '',
                  department: '',
                  clubId: '',
                  venueId: '',
                  coordinator: '',
                  status: '',
                  fromDate: '',
                  toDate: '',
                })
              }
            >
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <LoadingState message="Loading executive monitoring statistics..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label}>
                  <CardContent className="flex items-center justify-between p-5">
                    <div>
                      <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">{kpi.value}</p>
                    </div>
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${kpi.tone}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Club-Wise Events &amp; Participants</CardTitle>
                <CardDescription>Confirmed events and total student turnout per club</CardDescription>
              </CardHeader>
              <CardContent>
                {clubChartData.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500">No club statistics available.</p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%" minWidth={280} minHeight={220}>
                      <BarChart data={clubChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="events" name="Confirmed Events" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="participants" name="Participants" fill="#10B981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Venue Utilization</CardTitle>
                <CardDescription>Booked hours and confirmed event count by venue</CardDescription>
              </CardHeader>
              <CardContent>
                {venueChartData.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500">No venue utilization data.</p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%" minWidth={280} minHeight={220}>
                      <BarChart data={venueChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="bookedHours" name="Booked Hours" fill="#0F172A" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="events" name="Events" fill="#6366F1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Event Monitoring Log ({events.length})</CardTitle>
              <CardDescription>
                Live schedule, faculty coordinators, venues, and occupancy rates (read-only)
              </CardDescription>
            </CardHeader>
            {events.length === 0 ? (
              <CardContent>
                <EmptyState
                  title="No matching events"
                  description="Adjust your monitoring filters to view events."
                />
              </CardContent>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Event</th>
                      <th className="px-4 py-3">Club &amp; Dept</th>
                      <th className="px-4 py-3">Faculty Coordinator</th>
                      <th className="px-4 py-3">Venue</th>
                      <th className="px-4 py-3">Schedule (IST)</th>
                      <th className="px-4 py-3">Participation</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {events.map((ev) => (
                      <tr key={ev._id}>
                        <td className="px-4 py-3 font-medium text-slate-900">{ev.title}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <p className="font-medium text-slate-800">{ev.clubId?.name || '—'}</p>
                          <p>{ev.department}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {ev.facultyCoordinatorName}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{ev.venueId?.name || '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {ev.startTimeIST || formatISTDateTime(ev.startTime)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-800">
                          {ev.registeredCount || 0} / {ev.capacity} ({ev.occupancyRate ?? 0}%)
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={ev.status === 'confirmed' ? 'success' : 'danger'}>
                            {ev.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>Club Statistics</CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Club</th>
                      <th className="px-4 py-2.5">Faculty Coordinator</th>
                      <th className="px-4 py-2.5">Confirmed</th>
                      <th className="px-4 py-2.5">Participants</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.clubWiseStats || []).map((c) => (
                      <tr key={c.clubId}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {c.clubName} ({c.department})
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{c.facultyCoordinatorName}</td>
                        <td className="px-4 py-2.5 text-slate-700">{c.confirmedEvents}</td>
                        <td className="px-4 py-2.5 text-slate-700">{c.totalParticipants}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>Venue Summary</CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50 text-left font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Venue</th>
                      <th className="px-4 py-2.5">Capacity</th>
                      <th className="px-4 py-2.5">Confirmed Events</th>
                      <th className="px-4 py-2.5">Booked Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overview?.venueUtilization || []).map((v) => (
                      <tr key={v.venueId}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {v.venueName} ({v.building})
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{v.capacity}</td>
                        <td className="px-4 py-2.5 text-slate-700">{v.confirmedEventsCount}</td>
                        <td className="px-4 py-2.5 text-slate-700">{v.totalBookedHours} hrs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
