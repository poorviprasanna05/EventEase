import { Router } from 'express';
import { CLUB_STATUS, ROLES } from '../constants/roles.js';
import * as registrationController from '../controllers/registration.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { ApiError } from '../utils/ApiError.js';
import {
  eventIdParamSchema,
  myRegistrationsQuerySchema,
} from '../validators/registration.validator.js';

const router = Router();

function ensureApprovedIfClubAdmin(req, _res, next) {
  if (
    req.user.role === ROLES.CLUB_ADMIN &&
    (!req.club || req.club.status !== CLUB_STATUS.APPROVED)
  ) {
    return next(
      new ApiError(403, 'Your club must be approved by Main Admin.', {
        code: 'CLUB_NOT_APPROVED',
      })
    );
  }
  return next();
}

router.use(authenticate);

router.get(
  '/my',
  authorizeRoles(ROLES.STUDENT),
  validate(myRegistrationsQuerySchema),
  registrationController.listMyRegistrations
);

router.get(
  '/event/:eventId',
  authorizeRoles(ROLES.MAIN_ADMIN, ROLES.CLUB_ADMIN),
  ensureApprovedIfClubAdmin,
  validate(eventIdParamSchema),
  registrationController.listEventParticipants
);

router.post(
  '/:eventId',
  authorizeRoles(ROLES.STUDENT),
  validate(eventIdParamSchema),
  registrationController.registerForEvent
);

router.patch(
  '/:eventId/cancel',
  authorizeRoles(ROLES.STUDENT),
  validate(eventIdParamSchema),
  registrationController.cancelRegistration
);

export default router;
