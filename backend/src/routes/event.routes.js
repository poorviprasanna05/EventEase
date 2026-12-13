import { Router } from 'express';
import { uploadEventPoster } from '../config/upload.js';
import { ROLES } from '../constants/roles.js';
import * as eventController from '../controllers/event.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { ApiError } from '../utils/ApiError.js';
import {
  cancelEventSchema,
  checkAvailabilitySchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator.js';

const router = Router();

function requireCoordinatorOrMainAdminClubApproved(req, _res, next) {
  if (req.user.role === ROLES.CLUB_ADMIN && (!req.club || req.club.status !== 'approved')) {
    return next(
      new ApiError(403, 'Your club must be approved by Main Admin before managing events.', {
        code: 'CLUB_NOT_APPROVED',
      })
    );
  }
  return next();
}

router.use(authenticate);

router.get(
  '/check-availability',
  authorizeRoles(ROLES.MAIN_ADMIN, ROLES.CLUB_ADMIN),
  requireCoordinatorOrMainAdminClubApproved,
  validate(checkAvailabilitySchema),
  eventController.checkAvailability
);

router.get('/', validate(listEventsQuerySchema), eventController.listEvents);
router.get('/:id', validate(eventIdParamSchema), eventController.getEventById);

router.post(
  '/',
  authorizeRoles(ROLES.MAIN_ADMIN, ROLES.CLUB_ADMIN),
  requireCoordinatorOrMainAdminClubApproved,
  uploadEventPoster,
  validate(createEventSchema),
  eventController.createEvent
);

router.patch(
  '/:id',
  authorizeRoles(ROLES.MAIN_ADMIN, ROLES.CLUB_ADMIN),
  requireCoordinatorOrMainAdminClubApproved,
  uploadEventPoster,
  validate(updateEventSchema),
  eventController.updateEvent
);

router.patch(
  '/:id/cancel',
  authorizeRoles(ROLES.MAIN_ADMIN, ROLES.CLUB_ADMIN),
  requireCoordinatorOrMainAdminClubApproved,
  validate(cancelEventSchema),
  eventController.cancelEvent
);

export default router;
