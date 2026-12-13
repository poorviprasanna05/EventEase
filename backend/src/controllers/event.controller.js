import * as eventService from '../services/event.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listEvents = asyncHandler(async (req, res) => {
  const events = await eventService.listEvents({
    filters: req.query,
    requester: req.user,
  });
  res.status(200).json({ success: true, data: events });
});

export const getEventById = asyncHandler(async (req, res) => {
  const event = await eventService.getEventById({
    eventId: req.params.id,
    requester: req.user,
  });
  res.status(200).json({ success: true, data: event });
});

export const checkAvailability = asyncHandler(async (req, res) => {
  const result = await eventService.previewAvailability(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const createEvent = asyncHandler(async (req, res) => {
  const event = await eventService.createEvent({
    payload: req.body,
    posterFile: req.file,
    requester: req.user,
  });
  res.status(201).json({
    success: true,
    message: 'Event created and automatically confirmed.',
    data: event,
  });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const event = await eventService.updateEvent({
    eventId: req.params.id,
    payload: req.body,
    posterFile: req.file,
    requester: req.user,
  });
  res.status(200).json({
    success: true,
    message: 'Event updated and confirmed.',
    data: event,
  });
});

export const cancelEvent = asyncHandler(async (req, res) => {
  const event = await eventService.cancelEvent({
    eventId: req.params.id,
    reason: req.body.reason,
    requester: req.user,
  });
  res.status(200).json({
    success: true,
    message: 'Event cancelled and venue slot released.',
    data: event,
  });
});
