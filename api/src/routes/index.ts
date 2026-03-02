import { Router } from 'express';
import healthRouter from './health';
import authRouter from './auth';
import sportsRouter from './sports';
import coachesRouter from './coaches';
import bookingsRouter from './bookings';
import reviewsRouter from './reviews';
import webhooksRouter from './webhooks';
import adminRouter from './admin';
import blogRouter from './blog';
import availabilityRouter from './availability';

const router = Router();

router.use('/', healthRouter);
router.use('/auth', authRouter);
router.use('/sports', sportsRouter);
router.use('/coaches', coachesRouter);
router.use('/bookings', bookingsRouter);
router.use('/reviews', reviewsRouter);
router.use('/webhooks', webhooksRouter);
router.use('/admin', adminRouter);
router.use('/blog', blogRouter);
router.use('/availability', availabilityRouter);

export default router;
