import * as registrationService from '../services/registration.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const registerForEvent = asyncHandler(async (req, res) => {
  const result = await registrationService.registerForEvent({
    studentId: req.user._id,
    eventId: req.params.eventId,
  });
  res.status(201).json({
    success: true,
    message: 'Registered for event successfully.',
    data: result,
  });
});

export const cancelRegistration = asyncHandler(async (req, res) => {
  const result = await registrationService.cancelRegistration({
    studentId: req.user._id,
    eventId: req.params.eventId,
  });
  res.status(200).json({
    success: true,
    message: 'Registration cancelled successfully.',
    data: result,
  });
});

export const listMyRegistrations = asyncHandler(async (req, res) => {
  const registrations = await registrationService.listMyRegistrations({
    studentId: req.user._id,
    status: req.query.status,
  });
  res.status(200).json({
    success: true,
    data: registrations,
  });
});

export const listEventParticipants = asyncHandler(async (req, res) => {
  const result = await registrationService.listEventParticipants({
    eventId: req.params.eventId,
    requester: req.user,
  });
  res.status(200).json({
    success: true,
    data: result,
  });
});
