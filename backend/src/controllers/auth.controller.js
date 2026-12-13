import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const verifyUsn = asyncHandler(async (req, res) => {
  const result = await authService.verifyStudentUsn(req.body.usn);
  res.status(200).json({
    success: true,
    message: 'USN verified successfully.',
    data: result,
  });
});

export const registerStudent = asyncHandler(async (req, res) => {
  const result = await authService.registerStudent(req.body);
  res.status(201).json({
    success: true,
    message: 'Student account created successfully.',
    data: result,
  });
});

export const registerClub = asyncHandler(async (req, res) => {
  const result = await authService.registerClub(req.body);
  res.status(201).json({
    success: true,
    message: 'Club registration submitted and awaiting Main Admin approval.',
    data: result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    data: result,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
      club: req.club || null,
    },
  });
});
