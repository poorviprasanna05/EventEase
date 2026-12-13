import * as clubService from '../services/club.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const exploreClubs = asyncHandler(async (req, res) => {
  const clubs = await clubService.exploreClubs({
    requesterRole: req.user.role,
    q: req.query.q,
    department: req.query.department,
    status: req.query.status,
  });
  res.status(200).json({ success: true, data: clubs });
});

export const getClubById = asyncHandler(async (req, res) => {
  const club = await clubService.getClubById({
    clubId: req.params.id,
    requesterRole: req.user.role,
    requesterClubId: req.user.clubId,
  });
  res.status(200).json({ success: true, data: club });
});

export const getMyClub = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: req.club,
  });
});

export const updateMyClub = asyncHandler(async (req, res) => {
  const updated = await clubService.updateMyClub({
    clubId: req.club._id,
    updates: req.body,
  });
  res.status(200).json({
    success: true,
    message: 'Club information updated successfully.',
    data: updated,
  });
});
