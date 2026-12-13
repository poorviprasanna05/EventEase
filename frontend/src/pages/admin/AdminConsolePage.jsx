import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  Edit3,
  MapPin,
  Plus,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { adminApi, eventsApi, venuesApi } from '../../api/endpoints';
import { formatISTDateTime } from '../../utils/date';
import { CancelEventModal } from '../../components/domain/CancelEventModal';
import { EventFormModal } from '../../components/domain/EventFormModal';
import { ParticipantsModal } from '../../components/domain/ParticipantsModal';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { LoadingState } from '../../components/ui/LoadingState';
import { AdminClubsTab } from './AdminClubsTab';
import { AdminStudentsTab } from './AdminStudentsTab';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminVenuesTab } from './AdminVenuesTab';

export function AdminConsolePage() {
  const [tab, setTab] = useState('clubs');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [clubs, setClubs] = useState([]);
  const [clubStatusFilter, setClubStatusFilter] = useState('');
  const [venues, setVenues] = useState([]);
  const [studentRecords, setStudentRecords] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [events, setEvents] = useState([]);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [cancellingEvent, setCancellingEvent] = useState(null);
  const [participantsEvent, setParticipantsEvent] = useState(null);

  const notify = (type, message) => setFeedback({ type, message });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [clubsRes, venuesRes, studentsRes, usersRes, eventsRes] = await Promise.all([
        adminApi.listClubs(clubStatusFilter ? { status: clubStatusFilter } : undefined),
        venuesApi.list(),
        adminApi.listStudentRecords(studentSearch ? { q: studentSearch } : undefined),
        adminApi.listUsers(roleFilter ? { role: roleFilter } : undefined),
        eventsApi.list(),
      ]);

      setClubs(clubsRes.data || []);
      setVenues(venuesRes.data || []);
      setStudentRecords(studentsRes.data || []);
      setUsers(usersRes.data || []);
      setEvents(eventsRes.data || []);
    } catch (err) {
      notify('error', getApiErrorMessage(err, 'Failed to load admin console data.'));
    } finally {
      setLoading(false);
    }
  }, [clubStatusFilter, studentSearch, roleFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const approvedClubs = clubs.filter((c) => c.status === 'approved');
  const activeVenues = venues.filter((v) => v.isActive);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Main Admin Console</h1>
          <p className="mt-1 text-sm text-slate-600">
            Approve clubs, manage venues and authorized student USNs, provision management accounts,
            and monitor all college events.
          </p>
        </div>
        <Badge variant="brand">Maximum Concurrent Events: 2</Badge>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'clubs', label: 'Club Approvals', icon: Building2 },
          { id: 'venues', label: 'Venues', icon: MapPin },
          { id: 'students', label: 'Student USN Directory', icon: ShieldCheck },
          { id: 'users', label: 'Users & Management', icon: Users },
          { id: 'events', label: 'All Events', icon: Calendar },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.id}
              size="sm"
              variant={tab === item.id ? 'primary' : 'outline'}
              onClick={() => setTab(item.id)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </Button>
          );
        })}
      </div>

      {feedback.message && (
        <Alert variant={feedback.type === 'error' ? 'error' : 'success'}>
          {feedback.message}
        </Alert>
      )}

      {loading ? (
        <LoadingState message="Loading Main Admin console..." />
      ) : (
        <>
          {tab === 'clubs' && (
            <AdminClubsTab
              clubs={clubs}
              statusFilter={clubStatusFilter}
              onStatusFilterChange={setClubStatusFilter}
              onReload={loadAll}
              onNotify={notify}
            />
          )}

          {tab === 'venues' && (
            <AdminVenuesTab venues={venues} onReload={loadAll} onNotify={notify} />
          )}

          {tab === 'students' && (
            <AdminStudentsTab
              records={studentRecords}
              search={studentSearch}
              onSearchChange={setStudentSearch}
              onReload={loadAll}
              onNotify={notify}
            />
          )}

          {tab === 'users' && (
            <AdminUsersTab
              users={users}
              roleFilter={roleFilter}
              onRoleFilterChange={setRoleFilter}
              onReload={loadAll}
              onNotify={notify}
            />
          )}

          {tab === 'events' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-sm text-slate-600">
                  Create, update, cancel, or inspect participants for any college event.
                </p>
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
              <div className="space-y-3">
                {events.map((ev) => (
                  <Card key={ev._id}>
                    <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant={ev.status === 'confirmed' ? 'success' : 'danger'}>
                            {ev.status}
                          </Badge>
                          <Badge variant="brand">{ev.clubId?.name}</Badge>
                          {ev.isCollegeWideExclusive && <Badge variant="warning">College-Wide</Badge>}
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-slate-900">{ev.title}</h3>
                        <p className="text-xs text-slate-600">
                          {ev.startTimeIST || formatISTDateTime(ev.startTime)} • {ev.venueId?.name} •{' '}
                          {ev.registeredCount || 0} / {ev.capacity} registered
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setParticipantsEvent(ev)}
                        >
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
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setCancellingEvent(ev)}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <EventFormModal
        open={eventModalOpen}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        initialEvent={editingEvent}
        venues={activeVenues}
        approvedClubs={approvedClubs}
        isMainAdmin={true}
        onSuccess={() => {
          notify('success', editingEvent ? 'Event updated.' : 'Event created and confirmed.');
          loadAll();
        }}
      />

      <CancelEventModal
        open={Boolean(cancellingEvent)}
        onClose={() => setCancellingEvent(null)}
        event={cancellingEvent}
        onSuccess={() => {
          notify('success', 'Event cancelled and venue slot released.');
          loadAll();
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
