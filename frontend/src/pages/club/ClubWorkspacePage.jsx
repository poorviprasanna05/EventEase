import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Calendar, Edit3, Plus, Settings, Users, XCircle } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { clubsApi, eventsApi, venuesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { formatISTDateTime, resolveAssetUrl } from '../../utils/date';
import { CancelEventModal } from '../../components/domain/CancelEventModal';
import { EventFormModal } from '../../components/domain/EventFormModal';
import { ParticipantsModal } from '../../components/domain/ParticipantsModal';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Textarea } from '../../components/ui/Textarea';

const clubProfileSchema = z.object({
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(1500),
  contactEmail: z.string().trim().email('Valid email required').or(z.literal('')),
  facultyCoordinatorName: z.string().trim().min(2, 'Faculty coordinator name is required'),
  facultyCoordinatorEmail: z.string().trim().email('Valid faculty email required'),
  logoUrl: z.string().trim().url('Must be a valid URL').or(z.literal('')),
});

export function ClubWorkspacePage() {
  const { user, club: contextClub, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('events');
  const [club, setClub] = useState(contextClub);
  const [events, setEvents] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [cancellingEvent, setCancellingEvent] = useState(null);
  const [participantsEvent, setParticipantsEvent] = useState(null);

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfileForm,
    formState: profileFormState,
  } = useForm({
    resolver: zodResolver(clubProfileSchema),
  });

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const clubId = contextClub?._id || user?.clubId;
      const [clubRes, venuesRes, eventsRes] = await Promise.all([
        clubsApi.getMyClub(),
        venuesApi.list({ activeOnly: 'true' }),
        clubId ? eventsApi.list({ clubId }) : Promise.resolve({ data: [] }),
      ]);

      const fetchedClub = clubRes.data;
      setClub(fetchedClub);
      setVenues(venuesRes.data || []);
      setEvents(eventsRes.data || []);

      resetProfileForm({
        description: fetchedClub.description || '',
        contactEmail: fetchedClub.contactEmail || '',
        facultyCoordinatorName: fetchedClub.facultyCoordinatorName || '',
        facultyCoordinatorEmail: fetchedClub.facultyCoordinatorEmail || '',
        logoUrl: fetchedClub.logoUrl || '',
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load club studio.'));
    } finally {
      setLoading(false);
    }
  }, [contextClub?._id, user?.clubId, resetProfileForm]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleSaveProfile = async (values) => {
    setFeedback('');
    setError('');
    try {
      const payload = {
        description: values.description,
        facultyCoordinatorName: values.facultyCoordinatorName,
        facultyCoordinatorEmail: values.facultyCoordinatorEmail,
        ...(values.contactEmail ? { contactEmail: values.contactEmail } : {}),
        ...(values.logoUrl ? { logoUrl: values.logoUrl } : {}),
      };
      await clubsApi.updateMyClub(payload);
      await refreshProfile();
      await loadWorkspace();
      setFeedback('Club profile updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update club profile.'));
    }
  };

  if (loading) return <LoadingState message="Loading Club Coordinator Studio..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {club?.name || 'Club Coordinator Studio'}
            </h1>
            <Badge variant="success">Approved Club</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Manage your club details, publish events with smart 15-minute venue buffer checks, and
            track participants.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'events' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('events')}
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            My Events ({events.length})
          </Button>
          <Button
            variant={activeTab === 'profile' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setActiveTab('profile')}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Club Profile
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditingEvent(null);
              setEventModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Event
          </Button>
        </div>
      </div>

      {feedback && <Alert variant="success">{feedback}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      {activeTab === 'events' ? (
        events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No events created yet"
            description="Schedule your club's first event with automatic venue availability checks."
            action={
              <Button
                onClick={() => {
                  setEditingEvent(null);
                  setEventModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create First Event
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {events.map((ev) => {
              const posterSrc = resolveAssetUrl(ev.posterUrl);
              return (
                <Card key={ev._id}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      {posterSrc && (
                        <img
                          src={posterSrc}
                          alt={ev.title}
                          className="hidden sm:block h-16 w-24 rounded-lg border border-slate-200 object-cover shrink-0"
                        />
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={ev.status === 'confirmed' ? 'success' : 'danger'}>
                            {ev.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                          </Badge>
                          <Badge variant="brand">{ev.category}</Badge>
                          {ev.isCollegeWideExclusive && (
                            <Badge variant="warning">College-Wide</Badge>
                          )}
                        </div>
                        <h2 className="text-base font-semibold text-slate-900">{ev.title}</h2>
                        <p className="text-xs text-slate-600">
                          {ev.startTimeIST || formatISTDateTime(ev.startTime)} •{' '}
                          {ev.venueId?.name} • {ev.registeredCount || 0} / {ev.capacity} registered
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setParticipantsEvent(ev)}
                      >
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        Participants
                      </Button>
                      {ev.status === 'confirmed' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingEvent(ev);
                              setEventModalOpen(true);
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setCancellingEvent(ev)}
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Manage Club Information</CardTitle>
            <CardDescription>
              Update your public club description, contact email, and faculty coordinator details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleProfileSubmit(handleSaveProfile)}
              className="space-y-4"
              noValidate
            >
              <Textarea
                label="Club Description"
                rows={4}
                error={profileFormState.errors.description?.message}
                {...registerProfile('description')}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Club Contact Email"
                  type="email"
                  error={profileFormState.errors.contactEmail?.message}
                  {...registerProfile('contactEmail')}
                />
                <Input
                  label="Logo URL (Optional)"
                  placeholder="https://..."
                  error={profileFormState.errors.logoUrl?.message}
                  {...registerProfile('logoUrl')}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Faculty Coordinator Name"
                  error={profileFormState.errors.facultyCoordinatorName?.message}
                  {...registerProfile('facultyCoordinatorName')}
                />
                <Input
                  label="Faculty Coordinator Email"
                  type="email"
                  error={profileFormState.errors.facultyCoordinatorEmail?.message}
                  {...registerProfile('facultyCoordinatorEmail')}
                />
              </div>
              <div className="flex justify-end pt-2">
                <Button type="submit" isLoading={profileFormState.isSubmitting}>
                  Save Club Profile
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <EventFormModal
        open={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        initialEvent={editingEvent}
        venues={venues}
        isMainAdmin={false}
        onSuccess={() => {
          setFeedback(
            editingEvent ? 'Event updated successfully!' : 'Event created and confirmed!'
          );
          loadWorkspace();
        }}
      />

      <CancelEventModal
        open={Boolean(cancellingEvent)}
        onClose={() => setCancellingEvent(null)}
        event={cancellingEvent}
        onSuccess={() => {
          setFeedback('Event cancelled and venue slot released.');
          loadWorkspace();
        }}
      />

      <ParticipantsModal
        open={Boolean(participantsEvent)}
        onClose={() => setParticipantsEvent(null)}
        event={participantsEvent}
      />
    </div>
  );
}
