import { Router } from 'express';
import { MANAGEMENT_ROLES, ROLES } from '../constants/roles.js';
import * as monitoringController from '../controllers/monitoring.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { monitoringFilterSchema } from '../validators/monitoring.validator.js';

const router = Router();

// Strictly read-only (GET only) for Main Admin, Principal, Dean, HOD, and DHOD
router.use(authenticate, authorizeRoles(ROLES.MAIN_ADMIN, ...MANAGEMENT_ROLES));

router.get('/overview', validate(monitoringFilterSchema), monitoringController.getOverview);
router.get('/events', validate(monitoringFilterSchema), monitoringController.getEvents);
router.get('/clubs', validate(monitoringFilterSchema), monitoringController.getClubs);
router.get('/venues', validate(monitoringFilterSchema), monitoringController.getVenues);

export default router;
