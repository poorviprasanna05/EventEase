import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { registrationsApi } from '../../api/endpoints';
import { formatISTDateTime } from '../../utils/date';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingState } from '../../components/ui/LoadingState';

export function MyRegistrationsPage() {
  const [registrations, setRegistrations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = statusFilter ? { status: statusFilter } : undefined;
      const res = await registrationsApi.listMy(params);
      setRegistrations(res.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load your registrations.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadRegistrations();
  }, [loadRegistrations]);

  const handleCancel = async (eventId) => {
    setCancellingId(eventId);
    setFeedback('');
    setError('');
    try {
      await registrationsApi.cancel(eventId);
      setFeedback('Registration cancelled successfully.');
      await loadRegistrations();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to cancel registration.'));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#29212B]">My Event Registrations</h1>
          <p className="mt-1 text-sm text-[#716773]">
            Track your registered events and manage cancellations cleanly.
          </p>
        </div>

        <div className="flex gap-2">
          {[
            { value: '', label: 'All' },
            { value: 'registered', label: 'Active' },
            { value: 'cancelled', label: 'Cancelled' },
          ].map((tab) => (
            <Button
              key={tab.label}
              size="sm"
              variant={statusFilter === tab.value ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(tab.value)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {feedback && <Alert variant="success">{feedback}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <LoadingState message="Loading your registrations..." />
      ) : registrations.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No registrations found"
          description="Explore upcoming campus events and register for sessions that fit your schedule."
          action={
            <Link to="/events">
              <Button>Discover Events</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {registrations.map((reg) => {
            const ev = reg.eventId;
            return (
              <Card key={reg._id}>
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={reg.status === 'registered' ? 'success' : 'neutral'}>
                        {reg.status === 'registered' ? 'Registered' : 'Cancelled by You'}
                      </Badge>
                      {ev?.status === 'cancelled' && (
                        <Badge variant="danger">Event Cancelled</Badge>
                      )}
                      <span className="text-xs font-medium text-brand-700">
                        {ev?.clubId?.name}
                      </span>
                    </div>
                    <Link to={ev?._id ? `/events/${ev._id}` : '#'}>
                      <h2 className="text-base font-semibold text-[#29212B] hover:text-brand-600 transition-colors">
                        {ev?.title || 'Event'}
                      </h2>
                    </Link>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#716773]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                        {ev?.startTimeIST || formatISTDateTime(ev?.startTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                        {ev?.venueId?.name || 'Venue'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {ev?._id && (
                      <Link to={`/events/${ev._id}`}>
                        <Button variant="outline" size="sm">
                          View Details
                        </Button>
                      </Link>
                    )}
                    {reg.status === 'registered' && ev?.status === 'confirmed' && (
                      <Button
                        variant="danger"
                        size="sm"
                        isLoading={cancellingId === ev._id}
                        onClick={() => handleCancel(ev._id)}
                      >
                        Cancel Seat
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
