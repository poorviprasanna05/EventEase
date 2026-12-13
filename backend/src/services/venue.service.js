import { EVENT_STATUS } from '../constants/roles.js';
import { Event } from '../models/Event.js';
import { Venue } from '../models/Venue.js';
import { ApiError } from '../utils/ApiError.js';

export async function listVenues({ activeOnly = false } = {}) {
  const filter = activeOnly ? { isActive: true } : {};
  return Venue.find(filter).sort({ category: 1, name: 1 });
}

export async function createVenue(data) {
  const trimmedName = data.name.trim();
  const existing = await Venue.findOne({
    name: { $regex: `^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
  });
  if (existing) {
    throw new ApiError(409, `Venue "${trimmedName}" already exists.`, {
      code: 'VENUE_EXISTS',
    });
  }

  return Venue.create({
    ...data,
    name: trimmedName,
  });
}

export async function updateVenue(venueId, updates) {
  const venue = await Venue.findById(venueId);
  if (!venue) {
    throw new ApiError(404, 'Venue not found.', { code: 'VENUE_NOT_FOUND' });
  }

  if (updates.capacity !== undefined && updates.capacity < venue.capacity) {
    const conflictingFutureEvent = await Event.findOne({
      venueId: venue._id,
      status: EVENT_STATUS.CONFIRMED,
      endTime: { $gt: new Date() },
      capacity: { $gt: updates.capacity },
    }).select('title capacity');

    if (conflictingFutureEvent) {
      throw new ApiError(
        409,
        `Cannot reduce capacity below ${conflictingFutureEvent.capacity} because upcoming confirmed event "${conflictingFutureEvent.title}" relies on it.`,
        { code: 'VENUE_CAPACITY_IN_USE' }
      );
    }
  }

  Object.assign(venue, updates);
  await venue.save();
  return venue;
}
