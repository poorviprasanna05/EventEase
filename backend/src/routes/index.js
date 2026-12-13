import { Router } from 'express';
import authRoutes from './auth.routes.js';
import adminRoutes from './admin.routes.js';
import clubRoutes from './club.routes.js';
import eventRoutes from './event.routes.js';
import monitoringRoutes from './monitoring.routes.js';
import notificationRoutes from './notification.routes.js';
import registrationRoutes from './registration.routes.js';
import venueRoutes from './venue.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/clubs', clubRoutes);
router.use('/venues', venueRoutes);
router.use('/events', eventRoutes);
router.use('/registrations', registrationRoutes);
router.use('/notifications', notificationRoutes);
router.use('/monitoring', monitoringRoutes);

export default router;
