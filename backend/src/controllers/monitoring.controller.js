import * as monitoringService from '../services/monitoring.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getOverview = asyncHandler(async (req, res) => {
  const data = await monitoringService.getMonitoringOverview(req.query);
  res.status(200).json({ success: true, data });
});

export const getEvents = asyncHandler(async (req, res) => {
  const data = await monitoringService.getMonitoringEvents(req.query);
  res.status(200).json({ success: true, data });
});

export const getClubs = asyncHandler(async (req, res) => {
  const data = await monitoringService.getMonitoringClubs(req.query);
  res.status(200).json({ success: true, data });
});

export const getVenues = asyncHandler(async (req, res) => {
  const data = await monitoringService.getMonitoringVenues(req.query);
  res.status(200).json({ success: true, data });
});
