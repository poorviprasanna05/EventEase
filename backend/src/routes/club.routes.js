import { Router } from 'express';
import { ROLES } from '../constants/roles.js';
import * as clubController from '../controllers/club.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authorizeRoles, requireApprovedClub } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { objectIdParamSchema } from '../validators/admin.validator.js';
import { updateMyClubSchema } from '../validators/club.validator.js';

const router = Router();

router.use(authenticate);

// Club coordinator manages their own approved club profile
router.get('/my', authorizeRoles(ROLES.CLUB_ADMIN), requireApprovedClub, clubController.getMyClub);
router.patch(
  '/my',
  authorizeRoles(ROLES.CLUB_ADMIN),
  requireApprovedClub,
  validate(updateMyClubSchema),
  clubController.updateMyClub
);

// Explore clubs (read-only for students; no join-club route)
router.get('/', clubController.exploreClubs);
router.get('/:id', validate(objectIdParamSchema), clubController.getClubById);

export default router;
