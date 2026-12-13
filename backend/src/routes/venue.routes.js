import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as venueController from '../controllers/venue.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { createVenueSchema, updateVenueSchema } from '../validators/venue.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', venueController.listVenues);
router.post('/', authorizeRoles(ROLES.MAIN_ADMIN), validate(createVenueSchema), venueController.createVenue);
router.patch('/:id', authorizeRoles(ROLES.MAIN_ADMIN), validate(updateVenueSchema), venueController.updateVenue);

export default router;
