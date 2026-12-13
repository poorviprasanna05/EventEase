import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Edit3, MapPin, Plus, Power, PowerOff } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { venuesApi } from '../../api/endpoints';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';

const VENUE_CATEGORY_OPTIONS = [
  { value: 'Seminar Hall', label: 'Seminar Hall' },
  { value: 'Sports Complex', label: 'Sports Complex' },
  { value: 'Laboratory', label: 'Laboratory' },
  { value: 'Classroom', label: 'Classroom' },
];

const venueSchema = z.object({
  name: z.string().trim().min(2, 'Venue name is required'),
  category: z.enum(['Seminar Hall', 'Sports Complex', 'Laboratory', 'Classroom']),
  building: z.string().trim().min(2, 'Building is required'),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1'),
  amenitiesText: z.string().optional(),
  isActive: z.boolean().default(true),
});

export function AdminVenuesTab({ venues, onReload, onNotify }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [modalError, setModalError] = useState('');
  const [togglingId, setTogglingId] = useState(null);

  const form = useForm({
    resolver: zodResolver(venueSchema),
    defaultValues: {
      name: '',
      category: 'Seminar Hall',
      building: '',
      capacity: 100,
      amenitiesText: '',
      isActive: true,
    },
  });

  const openCreate = () => {
    setEditingVenue(null);
    setModalError('');
    form.reset({
      name: '',
      category: 'Seminar Hall',
      building: '',
      capacity: 100,
      amenitiesText: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (venue) => {
    setEditingVenue(venue);
    setModalError('');
    form.reset({
      name: venue.name,
      category: venue.category || 'Seminar Hall',
      building: venue.building,
      capacity: venue.capacity,
      amenitiesText: (venue.amenities || []).join(', '),
      isActive: venue.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (values) => {
    setModalError('');
    const amenities = (values.amenitiesText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: values.name,
      category: values.category,
      building: values.building,
      capacity: values.capacity,
      amenities,
      isActive: values.isActive,
    };

    try {
      if (editingVenue) {
        await venuesApi.update(editingVenue._id, payload);
        onNotify('success', 'Venue updated successfully.');
      } else {
        await venuesApi.create(payload);
        onNotify('success', 'Venue created successfully.');
      }
      setModalOpen(false);
      await onReload();
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to save venue.');
      setModalError(msg);
      onNotify('error', msg);
    }
  };

  const handleToggleActive = async (venue) => {
    setTogglingId(venue._id);
    try {
      await venuesApi.update(venue._id, { isActive: !venue.isActive });
      onNotify(
        'success',
        `Venue "${venue.name}" ${!venue.isActive ? 'activated' : 'deactivated'}.`
      );
      await onReload();
    } catch (err) {
      onNotify('error', getApiErrorMessage(err, 'Failed to update venue status.'));
    } finally {
      setTogglingId(null);
    }
  };

  const filteredVenues = categoryFilter
    ? venues.filter((v) => (v.category || 'Seminar Hall') === categoryFilter)
    : venues;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Manage campus venues, categories, capacities, amenities, and active availability.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-48">
            <Select
              aria-label="Filter by venue category"
              placeholder="All Categories"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              options={VENUE_CATEGORY_OPTIONS}
            />
          </div>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Venue
          </Button>
        </div>
      </div>

      {filteredVenues.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No venues found"
          description="Add your first campus venue or clear the category filter."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVenues.map((v) => (
            <Card key={v._id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="mb-1 flex flex-wrap gap-1.5">
                      <Badge variant="brand">{v.category || 'Seminar Hall'}</Badge>
                      <Badge variant={v.isActive ? 'success' : 'neutral'}>
                        {v.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{v.name}</h3>
                    <p className="text-xs text-slate-500">{v.building}</p>
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-700">Capacity: {v.capacity} seats</p>
                {v.amenities?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {v.amenities.map((a) => (
                      <Badge key={a} variant="neutral">
                        {a}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(v)}>
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit Venue
                  </Button>
                  <Button
                    variant={v.isActive ? 'ghost' : 'primary'}
                    size="sm"
                    isLoading={togglingId === v._id}
                    onClick={() => handleToggleActive(v)}
                  >
                    {v.isActive ? (
                      <>
                        <PowerOff className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
                        Deactivate
                      </>
                    ) : (
                      <>
                        <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        Activate
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingVenue ? 'Edit Venue' : 'Add Campus Venue'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={form.handleSubmit(handleSave)} className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Venue Name"
              placeholder="TAP Seminar Hall"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
            <Select
              label="Category"
              options={VENUE_CATEGORY_OPTIONS}
              error={form.formState.errors.category?.message}
              {...form.register('category')}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Building / Block"
              placeholder="Academic Block A"
              error={form.formState.errors.building?.message}
              {...form.register('building')}
            />
            <Input
              label="Seating Capacity"
              type="number"
              min={1}
              error={form.formState.errors.capacity?.message}
              {...form.register('capacity')}
            />
          </div>
          <Input
            label="Amenities (comma-separated)"
            placeholder="Projector, Audio System, AC"
            {...form.register('amenitiesText')}
          />
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 rounded" {...form.register('isActive')} />
            Active for event scheduling
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={form.formState.isSubmitting}>
              Save Venue
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
