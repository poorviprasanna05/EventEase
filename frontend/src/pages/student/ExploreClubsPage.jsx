import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Calendar, Mail, Search, User } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { clubsApi, eventsApi } from '../../api/endpoints';
import { formatISTDateTime } from '../../utils/date';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardFooter } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';

export function ExploreClubsPage() {
  const [clubs, setClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ q: '', department: '' });

  const [selectedClub, setSelectedClub] = useState(null);
  const [clubEvents, setClubEvents] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);

  const loadClubs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const clean = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
      const res = await clubsApi.explore(clean);
      setClubs(res.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load clubs.'));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadClubs();
  }, [loadClubs]);

  const handleOpenClub = async (club) => {
    setSelectedClub(club);
    setModalLoading(true);
    try {
      const [detailRes, eventsRes] = await Promise.all([
        clubsApi.getById(club._id),
        eventsApi.list({ clubId: club._id, status: 'confirmed' }),
      ]);
      setSelectedClub(detailRes.data || club);
      setClubEvents(eventsRes.data || []);
    } catch {
      setClubEvents([]);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#29212B]">Explore College Clubs</h1>
        <p className="mt-1 text-sm text-[#716773]">
          Discover approved clubs, their faculty coordinators, and upcoming events open for student participation.
        </p>
      </div>

      <Card className="bg-[#FFF1F5]/60 border-[#F3DCE7]">
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                placeholder="Search clubs by name, focus area, or faculty coordinator..."
                icon={Search}
                value={filters.q}
                onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              />
            </div>
            <Input
              placeholder="Filter by department (e.g. CSE)"
              value={filters.department}
              onChange={(e) => setFilters((f) => ({ ...f, department: e.target.value }))}
            />
          </div>
        </CardContent>
      </Card>

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <LoadingState message="Loading approved clubs..." />
      ) : clubs.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No clubs found"
          description="No approved clubs matched your search criteria."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {clubs.map((club) => (
            <Card key={club._id} className="flex h-full flex-col">
              <CardContent className="flex-1 space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="brand">{club.department}</Badge>
                  <Badge variant="success">Approved</Badge>
                </div>
                <h2 className="text-lg font-semibold text-[#29212B]">{club.name}</h2>
                <p className="line-clamp-3 text-sm text-[#716773] leading-relaxed">
                  {club.description}
                </p>
                <div className="space-y-1.5 pt-2 text-xs text-[#716773]">
                  <p className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                    Faculty Coordinator: {club.facultyCoordinatorName}
                  </p>
                  {club.contactEmail && (
                    <p className="flex items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                      {club.contactEmail}
                    </p>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex justify-end px-5 py-3">
                <Button variant="outline" size="sm" onClick={() => handleOpenClub(club)}>
                  View Club &amp; Events
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedClub)}
        onClose={() => setSelectedClub(null)}
        title={selectedClub?.name || 'Club Details'}
        description={
          selectedClub ? `${selectedClub.department} • Faculty: ${selectedClub.facultyCoordinatorName}` : undefined
        }
      >
        {selectedClub && (
          <div className="space-y-5">
            <p className="text-sm text-[#29212B] leading-relaxed">{selectedClub.description}</p>
            <div className="rounded-lg border border-[#F3DCE7] bg-[#FFF1F5] p-3.5 text-xs text-[#716773] space-y-1">
              <p>
                <strong className="text-[#29212B]">Faculty Email:</strong> {selectedClub.facultyCoordinatorEmail}
              </p>
              {selectedClub.contactEmail && (
                <p>
                  <strong className="text-[#29212B]">Club Contact:</strong> {selectedClub.contactEmail}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#29212B]">Events Hosted by {selectedClub.name}</h3>
              {modalLoading ? (
                <LoadingState message="Loading club events..." />
              ) : clubEvents.length === 0 ? (
                <p className="mt-2 text-xs text-[#716773]">No confirmed events scheduled yet.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {clubEvents.map((ev) => (
                    <div
                      key={ev._id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#F3DCE7] bg-white p-3 hover:border-[#F8BBD0] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#29212B]">{ev.title}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#716773]">
                          <Calendar className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
                          {ev.startTimeIST || formatISTDateTime(ev.startTime)} • {ev.venueId?.name}
                        </p>
                      </div>
                      <Link to={`/events/${ev._id}`} onClick={() => setSelectedClub(null)}>
                        <Button size="sm" variant="primary">
                          View Event
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
