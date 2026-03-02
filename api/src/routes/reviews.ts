import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../config/database';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { AppError } from '../middleware/errorHandler';
import { queueEmail } from '../jobs/queues';

const router = Router();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const createReviewSchema = z.object({
  booking_id: z.string().uuid('booking_id must be a valid UUID'),
  overall_rating: z
    .number()
    .min(1, 'Rating must be at least 1')
    .max(5, 'Rating must not exceed 5')
    .multipleOf(0.5, 'Rating must be in 0.5 increments'),
  sub_ratings: z.record(z.string(), z.number().min(1).max(5)).optional(),
  text: z
    .string()
    .min(50, 'Review text must be at least 50 characters')
    .max(1000, 'Review text must not exceed 1000 characters'),
});

const coachResponseSchema = z.object({
  coach_response: z
    .string()
    .min(1, 'Response cannot be empty')
    .max(1000, 'Response must not exceed 1000 characters'),
});

// ---------------------------------------------------------------------------
// POST /reviews  --  Create a review for a completed booking (parent only)
// ---------------------------------------------------------------------------

router.post(
  '/',
  authenticate,
  requireRole('parent'),
  validate(createReviewSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { booking_id, overall_rating, sub_ratings, text } = req.body;
      const userId = req.user!.userId;

      // Verify booking exists and belongs to the reviewer
      const booking = await db('bookings')
        .where({ id: booking_id, client_user_id: userId })
        .first();

      if (!booking) {
        throw new AppError('Booking not found or does not belong to you', 404);
      }

      if (booking.status !== 'completed') {
        throw new AppError(
          'You can only review a completed booking',
          400,
        );
      }

      // Verify no existing review for this booking
      const existingReview = await db('reviews')
        .where({ booking_id })
        .first();

      if (existingReview) {
        throw new AppError('A review already exists for this booking', 409);
      }

      // Insert the review
      const [review] = await db('reviews')
        .insert({
          booking_id,
          reviewer_user_id: userId,
          coach_profile_id: booking.coach_profile_id,
          overall_rating,
          sub_ratings: sub_ratings ? JSON.stringify(sub_ratings) : '{}',
          text,
        })
        .returning('*');

      // Recalculate the coach's average rating from all their reviews
      const [{ avg }] = await db('reviews')
        .where({ coach_profile_id: booking.coach_profile_id })
        .avg('overall_rating as avg');

      const averageRating = parseFloat(parseFloat(avg as string).toFixed(1));

      await db('coach_profiles')
        .where({ id: booking.coach_profile_id })
        .update({ updated_at: new Date() });

      // Notify the coach about the new review
      const coachProfile = await db('coach_profiles')
        .where({ id: booking.coach_profile_id })
        .first();

      if (coachProfile) {
        const coachUser = await db('users')
          .where({ id: coachProfile.user_id })
          .first();

        if (coachUser) {
          await queueEmail(
            coachUser.email,
            'New Review Received',
            `<p>Hi ${coachUser.first_name},</p>
             <p>You received a new ${overall_rating}-star review!</p>
             <p>"${text.slice(0, 200)}${text.length > 200 ? '...' : ''}"</p>
             <p>Your updated average rating is ${averageRating}.</p>`,
          );
        }
      }

      res.status(201).json({
        status: 'success',
        data: {
          review,
          coach_average_rating: averageRating,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// GET /reviews  --  List reviews for a coach (public)
// ---------------------------------------------------------------------------

router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = req.query.coach_profile_id as string;

      if (!coachProfileId) {
        throw new AppError('coach_profile_id query parameter is required', 400);
      }

      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
      const offset = (page - 1) * limit;
      const sort = (req.query.sort as string) || 'newest';

      // Determine sort column and direction
      let orderColumn = 'reviews.created_at';
      let orderDir: 'asc' | 'desc' = 'desc';

      if (sort === 'oldest') {
        orderDir = 'asc';
      } else if (sort === 'highest') {
        orderColumn = 'reviews.overall_rating';
        orderDir = 'desc';
      } else if (sort === 'lowest') {
        orderColumn = 'reviews.overall_rating';
        orderDir = 'asc';
      }

      // Count total reviews
      const [{ count }] = await db('reviews')
        .where({ coach_profile_id: coachProfileId })
        .count('id as count');

      const total = parseInt(count as string, 10);

      // Average rating
      const [{ avg }] = await db('reviews')
        .where({ coach_profile_id: coachProfileId })
        .avg('overall_rating as avg');

      const averageRating = avg
        ? parseFloat(parseFloat(avg as string).toFixed(1))
        : null;

      // Fetch reviews with reviewer names
      const reviews = await db('reviews')
        .join('users', 'reviews.reviewer_user_id', 'users.id')
        .where('reviews.coach_profile_id', coachProfileId)
        .select(
          'reviews.id',
          'reviews.overall_rating',
          'reviews.sub_ratings',
          'reviews.text',
          'reviews.coach_response',
          'reviews.created_at',
          'users.first_name as reviewer_first_name',
          db.raw("LEFT(users.last_name, 1) as reviewer_last_initial"),
        )
        .orderBy(orderColumn, orderDir)
        .limit(limit)
        .offset(offset);

      res.json({
        status: 'success',
        data: {
          reviews,
          average_rating: averageRating,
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
// POST /reviews/:id/respond  --  Coach responds to a review
// ---------------------------------------------------------------------------

router.post(
  '/:id/respond',
  authenticate,
  requireRole('coach'),
  validate(coachResponseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reviewId = req.params.id;
      const userId = req.user!.userId;
      const { coach_response } = req.body;

      // Fetch the review and verify the coach owns it
      const review = await db('reviews')
        .join('coach_profiles', 'reviews.coach_profile_id', 'coach_profiles.id')
        .where('reviews.id', reviewId)
        .select('reviews.*', 'coach_profiles.user_id as coach_user_id')
        .first();

      if (!review) {
        throw new AppError('Review not found', 404);
      }

      if (review.coach_user_id !== userId) {
        throw new AppError('You can only respond to reviews for your own sessions', 403);
      }

      if (review.coach_response) {
        throw new AppError('A response has already been submitted for this review', 409);
      }

      const [updated] = await db('reviews')
        .where({ id: reviewId })
        .update({
          coach_response,
          updated_at: new Date(),
        })
        .returning('*');

      res.json({
        status: 'success',
        data: { review: updated },
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
