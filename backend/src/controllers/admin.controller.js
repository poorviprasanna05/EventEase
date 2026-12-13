import * as adminService from '../services/admin.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function parseBooleanQuery(value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

export const listClubs = asyncHandler(async (req, res) => {
  const clubs = await adminService.listAllClubs({
    status: req.query.status,
    department: req.query.department,
    q: req.query.q,
  });
  res.status(200).json({ success: true, data: clubs });
});

export const updateClubStatus = asyncHandler(async (req, res) => {
  const club = await adminService.updateClubStatus({
    clubId: req.params.id,
    status: req.body.status,
    rejectionReason: req.body.rejectionReason,
    reviewerId: req.user._id,
  });
  res.status(200).json({
    success: true,
    message: `Club status updated to ${club.status}.`,
    data: club,
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const users = await adminService.listUsers({
    role: req.query.role,
    isActive: parseBooleanQuery(req.query.isActive),
    q: req.query.q,
  });
  res.status(200).json({ success: true, data: users });
});

export const createManagementUser = asyncHandler(async (req, res) => {
  const user = await adminService.createManagementUser(req.body);
  res.status(201).json({
    success: true,
    message: `Management account (${user.role}) created successfully.`,
    data: user,
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserActiveStatus({
    targetUserId: req.params.id,
    isActive: req.body.isActive,
    actorUserId: req.user._id,
  });
  res.status(200).json({
    success: true,
    message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully.`,
    data: user,
  });
});

export const listStudentRecords = asyncHandler(async (req, res) => {
  const records = await adminService.listStudentRecords({
    department: req.query.department,
    isEligible: parseBooleanQuery(req.query.isEligible),
    isRegistered: parseBooleanQuery(req.query.isRegistered),
    q: req.query.q,
  });
  res.status(200).json({ success: true, data: records });
});

export const createStudentRecord = asyncHandler(async (req, res) => {
  const record = await adminService.createStudentRecord(req.body);
  res.status(201).json({
    success: true,
    message: 'Authorized student USN record created.',
    data: record,
  });
});

export const bulkCreateStudentRecords = asyncHandler(async (req, res) => {
  const summary = await adminService.bulkCreateStudentRecords(req.body.records);
  res.status(201).json({
    success: true,
    message: `Imported ${summary.insertedCount} student record(s).`,
    data: summary,
  });
});

export const updateStudentRecord = asyncHandler(async (req, res) => {
  const record = await adminService.updateStudentRecord(req.params.id, req.body);
  res.status(200).json({
    success: true,
    message: 'Student record updated.',
    data: record,
  });
});

export const deleteStudentRecord = asyncHandler(async (req, res) => {
  await adminService.deleteStudentRecord(req.params.id);
  res.status(200).json({
    success: true,
    message: 'Student record deleted.',
  });
});
