import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../config/database';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { AppError } from '../middleware/errorHandler';
import {
  createBooking,
  cancelBooking,
  rescheduleBooking,
} from '../services/bookingService';
import { queueEmail } from '../jobs/queues';
import { bookingRateLimiter } from '../middleware/rateLimit';

const router = Router();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const createBookingSchema = z.object({
  session_type_id: z.string().uuid('session_type_id must be a valid UUID'),
  coach_profile_id: z.string().uuid('coach_profile_id must be a valid UUID'),
  scheduled_at: z.string().refine(
    (val) => !isNaN(Date.parse(val)),
    { message: 'scheduled_at must be a valid ISO 8601 datetime' },
  ),
  notes: z.string().max(1000).optional(),
});

const rescheduleSchema = z.object({
  new_scheduled_at: z.string().refine(
    (val) => !isNaN(Date.parse(val)),
    { message: 'new_scheduled_at must be a valid ISO 8601 datetime' },
  ),
});

// ---------------------------------------------------------------------------
// POST /bookings  --  Create a new booking (authenticated parent)
// ---------------------------------------------------------------------------

router.post(
  '/',
  authenticate,
  requireRole('parent'),
  bookingRateLimiter,
  validate(createBookingSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { session_type_id, coach_profile_id, scheduled_at, notes } = req.body;
      const idempotencyKey = req.headers['idempotency-key'] as string | undefined;

      const booking = await createBooking({
        sessionTypeId: session_type_id,
        coachProfileId: coach_profile_id,
        scheduledAt: scheduled_at,
        clientUserId: req.user!.userId,
        notes,
        idempotencyKey,
      });

      res.status(201).json({
        status: 'success',
        data: { booking },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// GET /bookings  --  List bookings for the authenticated user
// ---------------------------------------------------------------------------

router.get(
  '/',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
      const offset = (page - 1) * limit;
      const statusFilter = req.query.status as string | undefined;

      const userId = req.user!.userId;
      const role = req.user!.role;

      // Build the base query depending on the user's role
      let query = db('bookings')
        .join('session_types', 'bookings.session_type_id', 'session_types.id')
        .join('coach_profiles', 'bookings.coach_profile_id', 'coach_profiles.id')
        .join('users as coach_user', 'coach_profiles.user_id', 'coach_user.id')
        .join('users as client_user', 'bookings.client_user_id', 'client_user.id');

      if (role === 'coach') {
        // Coach sees bookings for their coach profile
        const coachProfile = await db('coach_profiles')
          .where({ user_id: userId })
          .first();

        if (!coachProfile) {
          throw new AppError('Coach profile not found', 404);
        }

        query = query.where('bookings.coach_profile_id', coachProfile.id);
      } else {
        // Parent sees their own bookings
        query = query.where('bookings.client_user_id', userId);
      }

      if (statusFilter) {
        query = query.where('bookings.status', statusFilter);
      }

      // Count total results
      const [{ count }] = await query.clone().count('bookings.id as count');
      const total = parseInt(count as string, 10);

      // Fetch paginated results
      const bookings = await query
        .select(
          'bookings.*',
          'session_types.name as session_type_name',
          'session_types.description as session_type_description',
          'session_types.is_virtual',
          'coach_profiles.display_name as coach_display_name',
          'coach_user.first_name as coach_first_name',
          'coach_user.last_name as coach_last_name',
          'client_user.first_name as client_first_name',
          'client_user.last_name as client_last_name',
          'client_user.email as client_email',
        )
        .orderBy('bookings.scheduled_at', 'desc')
        .limit(limit)
        .offset(offset);

      res.json({
        status: 'success',
        data: {
          bookings,
          pagination: {
            page,
            limit,
            total,
            total_pages: Math.ceil(total / limit),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// GET /bookings/:id  --  Get booking details (owner only)
// ---------------------------------------------------------------------------

router.get(
  '/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bookingId = req.params.id;
      const userId = req.user!.userId;

      const booking = await db('bookings')
        .join('session_types', 'bookings.session_type_id', 'session_types.id')
        .join('coach_profiles', 'bookings.coach_profile_id', 'coach_profiles.id')
        .join('users as coach_user', 'coach_profiles.user_id', 'coach_user.id')
        .join('users as client_user', 'bookings.client_user_id', 'client_user.id')
        .where('bookings.id', bookingId)
        .select(
          'bookings.*',
          'session_types.name as session_type_name',
          'session_types.description as session_type_description',
          'session_types.duration_minutes as session_duration',
          'session_types.is_virtual',
          'coach_profiles.display_name as coach_display_name',
          'coach_profiles.user_id as coach_user_id',
          'coach_user.first_name as coach_first_name',
          'coach_user.last_name as coach_last_name',
          'coach_user.email as coach_email',
          'client_user.first_name as client_first_name',
          'client_user.last_name as client_last_name',
          'client_user.email as client_email',
        )
        .first();

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      // Verify the requesting user is either the client or the coach
      const isClient = booking.client_user_id === userId;
      const isCoach = booking.coach_user_id === userId;

      if (!isClient && !isCoach) {
        throw new AppError('You do not have access to this booking', 403);
      }

      res.json({
        status: 'success',
        data: { booking },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// PATCH /bookings/:id/cancel  --  Cancel a booking (owner)
// ---------------------------------------------------------------------------

router.patch(
  '/:id/cancel',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bookingId = req.params.id;
      const reason = req.body.cancellation_reason as string | undefined;

      const booking = await cancelBooking(bookingId, req.user!.userId, reason);

      res.json({
        status: 'success',
        data: { booking },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// PATCH /bookings/:id/reschedule  --  Reschedule a booking (owner)
// ---------------------------------------------------------------------------

router.patch(
  '/:id/reschedule',
  authenticate,
  validate(rescheduleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bookingId = req.params.id;
      const { new_scheduled_at } = req.body;

      const booking = await rescheduleBooking(
        bookingId,
        new_scheduled_at,
        req.user!.userId,
      );

      res.json({
        status: 'success',
        data: { booking },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// PATCH /bookings/:id/complete  --  Mark as completed (coach only)
// ---------------------------------------------------------------------------

router.patch(
  '/:id/complete',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bookingId = req.params.id;
      const userId = req.user!.userId;

      const booking = await db('bookings')
        .join('coach_profiles', 'bookings.coach_profile_id', 'coach_profiles.id')
        .where('bookings.id', bookingId)
        .select('bookings.*', 'coach_profiles.user_id as coach_user_id')
        .first();

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      if (booking.coach_user_id !== userId) {
        throw new AppError('Only the coach can mark a booking as completed', 403);
      }

      if (booking.status !== 'confirmed') {
        throw new AppError(
          `Cannot complete a booking with status "${booking.status}"`,
          400,
        );
      }

      const [updated] = await db('bookings')
        .where({ id: bookingId })
        .update({ status: 'completed', updated_at: new Date() })
        .returning('*');

      // Increment the coach's total_sessions counter
      await db('coach_profiles')
        .where({ id: booking.coach_profile_id })
        .increment('total_sessions', 1);

      // Send review request email to the parent
      const clientUser = await db('users')
        .where({ id: booking.client_user_id })
        .first();

      if (clientUser) {
        await queueEmail(
          clientUser.email,
          'How was your session? Leave a review!',
          `<p>Hi ${clientUser.first_name},</p>
           <p>Your session has been marked as completed. We would love to hear about your experience!</p>
           <p>Please leave a review to help other parents find great coaches.</p>`,
        );
      }

      res.json({
        status: 'success',
        data: { booking: updated },
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
