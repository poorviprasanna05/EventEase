import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Search } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { eventsApi, registrationsApi, venuesApi } from '../../api/endpoints';
import { ROLES } from '../../constants/roles';
import { useAuth } from '../../context/AuthContext';
import { EventCard } from '../../components/domain/EventCard';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Select } from '../../components/ui/Select';

export function DiscoverEventsPage() {
  const { user } = useAuth();
  const isStudent = user?.role === ROLES.STUDENT;

  const [events, setEvents] = useState([]);
  const [venues, setVenues] = useState([]);
  const [registeredEventIds, setRegisteredEventIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [filters, setFilters] = useState({
    q: '',
    category: '',
    department: '',
    venueId: '',
    upcomingOnly: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const cleanFilters = Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== '' && v !== false)
      );

      const [eventsRes, venuesRes, myRegsRes] = await Promise.all([
        eventsApi.list(cleanFilters),
        venuesApi.list({ activeOnly: 'true' }),
        isStudent
          ? registrationsApi.listMy({ status: 'registered' })
          : Promise.resolve({ data: [] }),
      ]);

      setEvents(eventsRes.data || []);
      setVenues(venuesRes.data || []);
      setRegisteredEventIds(
        new Set(
          (myRegsRes.data || [])
            .map((r) => r.eventId?._id || r.eventId)
            .filter(Boolean)
        )
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load events.'));
    } finally {
      setLoading(false);
    }
  }, [filters, isStudent]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegister = async (eventId) => {
    setActionLoadingId(eventId);
    setFeedback({ type: '', message: '' });
    try {
      await registrationsApi.register(eventId);
      setFeedback({ type: 'success', message: 'Successfully registered for the event!' });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(err, 'Could not complete registration.'),
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#29212B]">Discover Campus Events</h1>
          <p className="mt-1 text-sm text-[#716773]">
            Browse confirmed events across college venues (all times shown in Asia/Kolkata IST).
          </p>
        </div>
      </div>

      <Card className="bg-[#FFF1F5]/60 border-[#F3DCE7]">
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <Input
                placeholder="Search by title, description, or coordinator..."
                icon={Search}
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              />
            </div>
            <Select
              placeholder="All Categories"
              value={filters.category}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              options={[
                { value: 'Technical', label: 'Technical' },
                { value: 'Workshop', label: 'Workshop' },
                { value: 'Seminar', label: 'Seminar' },
                { value: 'Cultural', label: 'Cultural' },
                { value: 'Sports', label: 'Sports' },
                { value: 'Official', label: 'Official' },
              ]}
            />
            <Select
              placeholder="All Venues"
              value={filters.venueId}
              onChange={(e) => setFilters((f) => ({ ...f, venueId: e.target.value }))}
              options={venues.map((v) => ({ value: v._id, label: v.name }))}
            />
            <Input
              placeholder="Department (e.g. CSE)"
              value={filters.department}
              onChange={(e) => setFilters((f) => ({ ...f, department: e.target.value }))}
            />
          </div>
          <div className="mt-3 flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#29212B] cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-[#F3DCE7] accent-brand-600 text-brand-600"
                checked={filters.upcomingOnly}
                onChange={(e) => setFilters((f) => ({ ...f, upcomingOnly: e.target.checked }))}
              />
              Show upcoming events only
            </label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFilters({ q: '', category: '', department: '', venueId: '', upcomingOnly: false })
              }
            >
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {feedback.message && (
        <Alert variant={feedback.type === 'success' ? 'success' : 'error'}>
          {feedback.message}
        </Alert>
      )}

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <LoadingState message="Loading campus events..." />
      ) : events.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events match your filters"
          description="Try clearing your search or checking back later for newly confirmed club events."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => {
            const alreadyRegistered = registeredEventIds.has(ev._id);
            const isFull = (ev.registeredCount || 0) >= (ev.capacity || 0);
            const isCancelled = ev.status !== 'confirmed';

            let footerAction = null;
            if (isStudent) {
              if (alreadyRegistered) {
                footerAction = (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Registered
                  </Badge>
                );
              } else if (isCancelled) {
                footerAction = <Badge variant="danger">Cancelled</Badge>;
              } else if (isFull) {
                footerAction = <Badge variant="warning">Full</Badge>;
              } else {
                footerAction = (
                  <Button
                    size="sm"
                    isLoading={actionLoadingId === ev._id}
                    onClick={() => handleRegister(ev._id)}
                  >
                    Register
                  </Button>
                );
              }
            }

            return <EventCard key={ev._id} event={ev} footerActions={footerAction} />;
          })}
        </div>
      )}
    </div>
  );
}
