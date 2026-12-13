import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  clubRegisterSchema,
  loginSchema,
  studentRegisterSchema,
  verifyUsnSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/student/verify-usn', authLimiter, validate(verifyUsnSchema), authController.verifyUsn);
router.post('/student/register', authLimiter, validate(studentRegisterSchema), authController.registerStudent);
router.post('/club/register', authLimiter, validate(clubRegisterSchema), authController.registerClub);
router.post('/login', authLimiter, validate(loginSchema), authController.login);

router.get('/me', authenticate, authController.getMe);

export default router;
