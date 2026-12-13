import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarCheck2, ImagePlus, RefreshCw, Upload } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axios';
import { eventsApi, venuesApi } from '../../api/endpoints';
import { resolveAssetUrl, toISTDateTimeLocalValue } from '../../utils/date';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';
import { Textarea } from '../ui/Textarea';
import { ConflictFeedback } from './ConflictFeedback';

const eventFormSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(3000),
  category: z.string().trim().min(2, 'Category is required'),
  department: z.string().trim().optional(),
  clubId: z.string().optional(),
  venueId: z.string().min(1, 'Please select a venue'),
  facultyCoordinatorName: z.string().trim().optional(),
  startTime: z.string().min(1, 'Start time is required'),
  endTime: z.string().min(1, 'End time is required'),
  registrationDeadline: z.string().optional(),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1'),
  isCollegeWideExclusive: z.boolean().optional().default(false),
});

export function EventFormModal({
  open,
  onClose,
  onSuccess,
  venues = [],
  approvedClubs = [],
  isMainAdmin = false,
  initialEvent = null,
}) {
  const isEditing = Boolean(initialEvent);
  const [posterFile, setPosterFile] = useState(null);
  const [posterPreview, setPosterPreview] = useState(null);
  const [serverError, setServerError] = useState('');
  const [conflictData, setConflictData] = useState(null);
  const [availabilityMessage, setAvailabilityMessage] = useState('');
  const [checkingSlot, setCheckingSlot] = useState(false);
  const [activeVenues, setActiveVenues] = useState(() =>
    (venues || []).filter((v) => v.isActive !== false)
  );
  const [loadingVenues, setLoadingVenues] = useState(false);
  const [venuesError, setVenuesError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'Technical',
      department: '',
      clubId: '',
      venueId: '',
      facultyCoordinatorName: '',
      startTime: '',
      endTime: '',
      registrationDeadline: '',
      capacity: 50,
      isCollegeWideExclusive: false,
    },
  });

  const fetchActiveVenues = useCallback(async () => {
    setLoadingVenues(true);
    setVenuesError('');
    try {
      const res = await venuesApi.list({ activeOnly: 'true' });
      const fetched = (res.data || []).filter((v) => v.isActive !== false);
      setActiveVenues(fetched);

      if (!initialEvent && fetched.length > 0 && !getValues('venueId')) {
        setValue('venueId', fetched[0]._id);
      }
    } catch (error) {
      setActiveVenues([]);
      setVenuesError(
        getApiErrorMessage(error, 'Failed to load active venues. Please try again.')
      );
    } finally {
      setLoadingVenues(false);
    }
  }, [initialEvent, getValues, setValue]);

  useEffect(() => {
    if (!open) return;
    setServerError('');
    setConflictData(null);
    setAvailabilityMessage('');
    setPosterFile(null);

    if (initialEvent) {
      reset({
        title: initialEvent.title || '',
        description: initialEvent.description || '',
        category: initialEvent.category || 'Technical',
        department: initialEvent.department || '',
        clubId: initialEvent.clubId?._id || initialEvent.clubId || '',
        venueId: initialEvent.venueId?._id || initialEvent.venueId || '',
        facultyCoordinatorName: initialEvent.facultyCoordinatorName || '',
        startTime: toISTDateTimeLocalValue(initialEvent.startTime),
        endTime: toISTDateTimeLocalValue(initialEvent.endTime),
        registrationDeadline: toISTDateTimeLocalValue(initialEvent.registrationDeadline),
        capacity: initialEvent.capacity || 50,
        isCollegeWideExclusive: Boolean(initialEvent.isCollegeWideExclusive),
      });
      setPosterPreview(resolveAssetUrl(initialEvent.posterUrl));
    } else {
      const initialList = (venues || []).filter((v) => v.isActive !== false);
      setActiveVenues(initialList);
      reset({
        title: '',
        description: '',
        category: 'Technical',
        department: '',
        clubId: approvedClubs[0]?._id || '',
        venueId: initialList[0]?._id || '',
        facultyCoordinatorName: '',
        startTime: '',
        endTime: '',
        registrationDeadline: '',
        capacity: 50,
        isCollegeWideExclusive: false,
      });
      setPosterPreview(null);
    }

    fetchActiveVenues();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialEvent, reset]);

  const selectedVenueId = watch('venueId');
  const selectedVenue = activeVenues.find((v) => v._id === selectedVenueId);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setServerError('');
    if (!file) {
      setPosterFile(null);
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setServerError('Invalid poster file type. Please choose a JPEG, PNG, or WebP image.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setServerError('Poster image must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setPosterFile(file);
    setPosterPreview(URL.createObjectURL(file));
  };

  const handleApplySuggestedSlot = (slot) => {
    if (!slot) return;
    setValue('startTime', toISTDateTimeLocalValue(slot.startTime), { shouldValidate: true });
    setValue('endTime', toISTDateTimeLocalValue(slot.endTime), { shouldValidate: true });
    setConflictData(null);
    setAvailabilityMessage('Suggested slot applied! Click Check Availability or Save to confirm.');
  };

  const handleCheckAvailability = async () => {
    const { venueId, startTime, endTime, isCollegeWideExclusive } = getValues();
    setServerError('');
    setConflictData(null);
    setAvailabilityMessage('');

    if (!venueId || !startTime || !endTime) {
      setServerError('Select a venue, start time, and end time first to check availability.');
      return;
    }

    setCheckingSlot(true);
    try {
      const res = await eventsApi.checkAvailability({
        venueId,
        startTime,
        endTime,
        isCollegeWideExclusive: Boolean(isCollegeWideExclusive),
        excludeEventId: initialEvent?._id,
      });

      if (res.data?.available) {
        setAvailabilityMessage(
          'Slot is available! Global max-2 capacity, same-venue 15-minute buffer, and college-wide checks passed.'
        );
      } else {
        setConflictData({
          conflictType: res.data?.conflictType,
          reason: res.data?.reason,
          conflictingEvent: res.data?.conflictingEvent,
          conflictingEvents: res.data?.conflictingEvents || null,
          suggestedSlot: res.data?.suggestedSlot || null,
          noSlotMessage: res.data?.noSlotMessage || null,
        });
      }
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Failed to check venue availability.'));
    } finally {
      setCheckingSlot(false);
    }
  };

  const onSubmit = async (values) => {
    setServerError('');
    setConflictData(null);
    setAvailabilityMessage('');

    if (isMainAdmin && !isEditing && !values.clubId) {
      setServerError('Please select an approved club for this event.');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('title', values.title);
      formData.append('description', values.description);
      formData.append('category', values.category);
      if (values.department) formData.append('department', values.department);
      if (isMainAdmin && !isEditing && values.clubId) formData.append('clubId', values.clubId);
      formData.append('venueId', values.venueId);
      if (values.facultyCoordinatorName) {
        formData.append('facultyCoordinatorName', values.facultyCoordinatorName);
      }
      formData.append('startTime', values.startTime);
      formData.append('endTime', values.endTime);
      if (values.registrationDeadline) {
        formData.append('registrationDeadline', values.registrationDeadline);
      }
      formData.append('capacity', String(values.capacity));
      formData.append('isCollegeWideExclusive', String(Boolean(values.isCollegeWideExclusive)));
      if (posterFile) {
        formData.append('poster', posterFile);
      }

      if (isEditing) {
        await eventsApi.update(initialEvent._id, formData);
      } else {
        await eventsApi.create(formData);
      }

      onSuccess();
      onClose();
    } catch (error) {
      const apiErr = error?.response?.data;
      if (error?.response?.status === 409 && apiErr?.details) {
        setConflictData({
          conflictType: apiErr.code,
          reason: apiErr.message,
          conflictingEvent: apiErr.details.conflictingEvent || null,
          conflictingEvents: apiErr.details.conflictingEvents || null,
          suggestedSlot: apiErr.details.suggestedSlot || null,
          noSlotMessage: apiErr.details.noSlotMessage || null,
        });
      } else {
        setServerError(getApiErrorMessage(error, 'Could not save event.'));
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Event & Re-Validate Schedule' : 'Create & Confirm Event'}
      description="All times use Asia/Kolkata (IST). Same-venue events require a 15-minute preparation gap."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && <Alert variant="error">{serverError}</Alert>}
        {availabilityMessage && <Alert variant="success">{availabilityMessage}</Alert>}
        {conflictData && (
          <ConflictFeedback
            reason={conflictData.reason}
            conflictingEvent={conflictData.conflictingEvent}
            conflictingEvents={conflictData.conflictingEvents}
            suggestedSlot={conflictData.suggestedSlot}
            noSlotMessage={conflictData.noSlotMessage}
            onApplySuggestedSlot={handleApplySuggestedSlot}
          />
        )}

        {isMainAdmin && !isEditing && (
          <Select
            label="Host Club (Approved Clubs)"
            placeholder="Select an approved club"
            options={approvedClubs.map((c) => ({
              value: c._id,
              label: `${c.name} (${c.department})`,
            }))}
            error={errors.clubId?.message}
            {...register('clubId')}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Event Title"
            placeholder="e.g. Cloud Native Workshop"
            error={errors.title?.message}
            {...register('title')}
          />
          <Select
            label="Category"
            options={[
              { value: 'Technical', label: 'Technical' },
              { value: 'Workshop', label: 'Workshop' },
              { value: 'Seminar', label: 'Seminar' },
              { value: 'Cultural', label: 'Cultural' },
              { value: 'Sports', label: 'Sports' },
              { value: 'Official', label: 'Official' },
            ]}
            error={errors.category?.message}
            {...register('category')}
          />
        </div>

        <Textarea
          label="Description"
          rows={3}
          placeholder="Describe the agenda, prerequisites, and speakers..."
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Select
              label="Venue"
              disabled={loadingVenues}
              placeholder={
                loadingVenues ? 'Loading active venues...' : 'Choose an active venue'
              }
              options={activeVenues.map((v) => ({
                value: v._id,
                label: `${v.name} — ${v.category || 'Venue'} (${v.building}, Cap: ${v.capacity})`,
              }))}
              error={errors.venueId?.message}
              {...register('venueId')}
            />
            {venuesError && (
              <div className="mt-2">
                <Alert variant="error">
                  <div className="flex items-center justify-between gap-2">
                    <span>{venuesError}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={fetchActiveVenues}
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Retry
                    </Button>
                  </div>
                </Alert>
              </div>
            )}
            {!loadingVenues && !venuesError && activeVenues.length === 0 && (
              <p className="mt-1.5 text-xs font-medium text-amber-700" role="status">
                No active venues available. Please contact the Main Admin.
              </p>
            )}
          </div>
          <Input
            label="Participant Capacity"
            type="number"
            min={1}
            max={selectedVenue?.capacity}
            helperText={
              selectedVenue
                ? `Maximum allowed for ${selectedVenue.name}: ${selectedVenue.capacity}`
                : undefined
            }
            error={errors.capacity?.message}
            {...register('capacity')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Start Time (IST)"
            type="datetime-local"
            error={errors.startTime?.message}
            {...register('startTime')}
          />
          <Input
            label="End Time (IST)"
            type="datetime-local"
            error={errors.endTime?.message}
            {...register('endTime')}
          />
          <Input
            label="Registration Deadline (Optional)"
            type="datetime-local"
            error={errors.registrationDeadline?.message}
            {...register('registrationDeadline')}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F3DCE7] bg-[#FFF1F5] px-4 py-3">
          <label className="flex items-center gap-2.5 text-sm text-[#29212B] cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-[#F3DCE7] accent-brand-600 text-brand-600 focus:ring-brand-500"
              {...register('isCollegeWideExclusive')}
            />
            <span>
              <strong>College-wide exclusive</strong>{' '}
              <span className="text-xs text-[#716773]">
                (Blocks other venues during this slot)
              </span>
            </span>
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            isLoading={checkingSlot}
            onClick={handleCheckAvailability}
          >
            <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
            Check Availability
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Department (Optional)"
            placeholder="Defaults to club department"
            {...register('department')}
          />
          <Input
            label="Faculty Coordinator (Optional)"
            placeholder="Defaults to club faculty coordinator"
            {...register('facultyCoordinatorName')}
          />
        </div>

        <div className="rounded-xl border border-dashed border-[#F8BBD0] bg-[#FFF1F5]/40 p-4">
          <label className="block text-sm font-medium text-[#29212B]">
            Event Poster (JPEG, PNG, WebP — Max 5 MB)
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#F3DCE7] bg-white px-3.5 py-2 text-xs font-medium text-[#29212B] hover:bg-[#FFF1F5] transition-colors">
              <Upload className="h-4 w-4 text-brand-600" aria-hidden="true" />
              {posterFile ? 'Change Poster' : 'Choose Image'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {posterPreview ? (
              <img
                src={posterPreview}
                alt="Poster preview"
                className="h-16 w-28 rounded-md border border-[#F3DCE7] object-cover"
              />
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#716773]">
                <ImagePlus className="h-4 w-4 text-brand-400" aria-hidden="true" />
                No poster selected
              </span>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-[#F3DCE7] pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isSubmitting
              ? 'Checking & Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Confirm & Publish Event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
