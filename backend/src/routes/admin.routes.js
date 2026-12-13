import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as adminController from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import {
  bulkStudentRecordsSchema,
  createManagementUserSchema,
  createStudentRecordSchema,
  objectIdParamSchema,
  updateClubStatusSchema,
  updateStudentRecordSchema,
  updateUserStatusSchema,
} from '../validators/admin.validator.js';

const router = Router();

router.use(authenticate, authorizeRoles(ROLES.MAIN_ADMIN));

// Clubs approval & oversight
router.get('/clubs', adminController.listClubs);
router.patch('/clubs/:id/status', validate(updateClubStatusSchema), adminController.updateClubStatus);

// Users & Management accounts (principal, dean, hod, dhod)
router.get('/users', adminController.listUsers);
router.post('/users/management', validate(createManagementUserSchema), adminController.createManagementUser);
router.patch('/users/:id/status', validate(updateUserStatusSchema), adminController.updateUserStatus);

// Authorized Student USN Directory
router.get('/student-records', adminController.listStudentRecords);
router.post('/student-records', validate(createStudentRecordSchema), adminController.createStudentRecord);
router.post('/student-records/bulk', validate(bulkStudentRecordsSchema), adminController.bulkCreateStudentRecords);
router.patch('/student-records/:id', validate(updateStudentRecordSchema), adminController.updateStudentRecord);
router.delete('/student-records/:id', validate(objectIdParamSchema), adminController.deleteStudentRecord);

export default router;
