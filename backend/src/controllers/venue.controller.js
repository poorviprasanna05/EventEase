import * as venueService from '../services/venue.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listVenues = asyncHandler(async (req, res) => {
  const activeOnly = req.query.activeOnly === 'true';
  const venues = await venueService.listVenues({ activeOnly });
  res.status(200).json({ success: true, data: venues });
});

export const createVenue = asyncHandler(async (req, res) => {
  const venue = await venueService.createVenue(req.body);
  res.status(201).json({
    success: true,
    message: 'Venue created successfully.',
    data: venue,
  });
});

export const updateVenue = asyncHandler(async (req, res) => {
  const venue = await venueService.updateVenue(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Venue updated successfully.',
    data: venue,
  });
});
