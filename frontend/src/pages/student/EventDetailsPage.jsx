import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Clock,
  MapPin,
  ShieldAlert,
  User,
  Users,
} from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { eventsApi, registrationsApi } from '../../api/endpoints';
import { ROLES } from '../../constants/roles';
import { useAuth } from '../../context/AuthContext';
import { formatISTDateTime, resolveAssetUrl } from '../../utils/date';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { LoadingState } from '../../components/ui/LoadingState';

export function EventDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isStudent = user?.role === ROLES.STUDENT;

  const [event, setEvent] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evRes, myRegsRes] = await Promise.all([
        eventsApi.getById(id),
        isStudent
          ? registrationsApi.listMy({ status: 'registered' })
          : Promise.resolve({ data: [] }),
      ]);
      setEvent(evRes.data);
      const regMatch = (myRegsRes.data || []).some(
        (r) => (r.eventId?._id || r.eventId) === id
      );
      setIsRegistered(regMatch);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load event details.'));
    } finally {
      setLoading(false);
    }
  }, [id, isStudent]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleRegister = async () => {
    setSubmitting(true);
    setFeedback({ type: '', message: '' });
    try {
      await registrationsApi.register(id);
      setFeedback({ type: 'success', message: 'You are now registered for this event!' });
      await loadDetails();
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err, 'Registration failed.') });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    setSubmitting(true);
    setFeedback({ type: '', message: '' });
    try {
      await registrationsApi.cancel(id);
      setFeedback({ type: 'info', message: 'Your registration has been cancelled.' });
      await loadDetails();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: getApiErrorMessage(err, 'Could not cancel registration.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState message="Loading event details..." />;
  if (error) return <Alert variant="error">{error}</Alert>;
  if (!event) return null;

  const posterSrc = resolveAssetUrl(event.posterUrl);
  const seatsLeft = Math.max(0, (event.capacity || 0) - (event.registeredCount || 0));

  return (
    <div className="space-y-6">
      <Link to="/events" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Events
      </Link>

      {feedback.message && (
        <Alert variant={feedback.type === 'error' ? 'error' : feedback.type === 'success' ? 'success' : 'info'}>
          {feedback.message}
        </Alert>
      )}

      <Card className="overflow-hidden">
        {posterSrc && (
          <div className="h-64 sm:h-80 w-full bg-[#29212B]">
            <img src={posterSrc} alt={`${event.title} poster`} className="h-full w-full object-cover" />
          </div>
        )}

        <CardContent className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand">{event.category}</Badge>
                <Badge variant={event.status === 'confirmed' ? 'success' : 'danger'}>
                  {event.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                </Badge>
                {event.isCollegeWideExclusive && (
                  <Badge variant="warning">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    College-Wide Exclusive
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#29212B]">{event.title}</h1>
              <p className="text-sm text-[#716773]">
                Organized by <strong className="text-[#29212B]">{event.clubId?.name}</strong> •{' '}
                {event.department}
              </p>
            </div>

            {isStudent && event.status === 'confirmed' && (
              <div>
                {isRegistered ? (
                  <Button variant="outline" isLoading={submitting} onClick={handleCancel}>
                    Cancel Registration
                  </Button>
                ) : (
                  <Button
                    isLoading={submitting}
                    disabled={seatsLeft === 0}
                    onClick={handleRegister}
                  >
                    {seatsLeft === 0 ? 'Event Full' : 'Register for Event'}
                  </Button>
                )}
              </div>
            )}
          </div>

          <p className="text-sm leading-relaxed text-[#29212B] whitespace-pre-line">
            {event.description}
          </p>

          <div className="grid gap-4 rounded-xl border border-[#F3DCE7] bg-[#FFF1F5] p-5 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#716773]">Schedule (IST)</p>
                <p className="font-medium text-[#29212B]">
                  {event.startTimeIST || formatISTDateTime(event.startTime)}
                </p>
                <p className="text-xs text-[#716773]">
                  Ends: {event.endTimeIST || formatISTDateTime(event.endTime)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#716773]">Venue</p>
                <p className="font-medium text-[#29212B]">{event.venueId?.name}</p>
                <p className="text-xs text-[#716773]">{event.venueId?.building}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Users className="mt-0.5 h-4 w-4 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#716773]">Capacity</p>
                <p className="font-medium text-[#29212B]">
                  {event.registeredCount || 0} / {event.capacity} registered
                </p>
                <p className="text-xs text-[#716773]">{seatsLeft} seats remaining</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <User className="mt-0.5 h-4 w-4 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#716773]">Faculty Coordinator</p>
                <p className="font-medium text-[#29212B]">{event.facultyCoordinatorName}</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#716773]">Registration Deadline</p>
                <p className="font-medium text-[#29212B]">
                  {event.registrationDeadlineIST ||
                    formatISTDateTime(event.registrationDeadline || event.startTime)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 text-brand-600" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#716773]">Host Club</p>
                <p className="font-medium text-[#29212B]">{event.clubId?.name}</p>
              </div>
            </div>
          </div>

          {event.status === 'cancelled' && event.cancellationReason && (
            <Alert variant="error" title="Event Cancelled">
              Reason: {event.cancellationReason}
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
