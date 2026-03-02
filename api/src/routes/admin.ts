import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../config/database';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { AppError } from '../middleware/errorHandler';
import { queueEmail } from '../jobs/queues';

const router = Router();

// All admin routes require authentication and admin role
router.use(authenticate, requireRole('admin'));

// ---------------------------------------------------------------------------
// Validation Schemas
// ---------------------------------------------------------------------------

const rejectCoachSchema = z.object({
  reason: z
    .string()
    .min(1, 'Rejection reason is required')
    .max(2000, 'Reason must not exceed 2000 characters'),
});

const updateSportSchema = z.object({
  is_active: z.boolean().optional(),
  display_order: z
    .number()
    .int()
    .min(0, 'Display order must be non-negative')
    .optional(),
});

// ---------------------------------------------------------------------------
// GET /admin/stats -- Platform-wide statistics
// ---------------------------------------------------------------------------

router.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Run all stat queries in parallel for efficiency
    const [
      coachCount,
      parentCount,
      bookingCount,
      revenueTotal,
      bookingsThisMonth,
      revenueThisMonth,
      pendingCoaches,
      activeSports,
    ] = await Promise.all([
      db('coach_profiles')
        .where('is_active', true)
        .count('id as count')
        .first(),

      db('users')
        .where('role', 'parent')
        .count('id as count')
        .first(),

      db('bookings')
        .count('id as count')
        .first(),

      db('bookings')
        .where('status', 'completed')
        .sum('platform_fee_cents as total')
        .first(),

      db('bookings')
        .where('created_at', '>=', startOfMonth.toISOString())
        .count('id as count')
        .first(),

      db('bookings')
        .where('status', 'completed')
        .andWhere('created_at', '>=', startOfMonth.toISOString())
        .sum('platform_fee_cents as total')
        .first(),

      db('coach_profiles')
        .where('is_active', false)
        .count('id as count')
        .first(),

      db('sports')
        .where('is_active', true)
        .count('id as count')
        .first(),
    ]);

    res.json({
      status: 'success',
      data: {
        stats: {
          total_coaches: Number(coachCount?.count) || 0,
          total_parents: Number(parentCount?.count) || 0,
          total_bookings: Number(bookingCount?.count) || 0,
          total_revenue_cents: Number(revenueTotal?.total) || 0,
          bookings_this_month: Number(bookingsThisMonth?.count) || 0,
          revenue_this_month_cents: Number(revenueThisMonth?.total) || 0,
          pending_coaches: Number(pendingCoaches?.count) || 0,
          sports_active: Number(activeSports?.count) || 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /admin/coaches -- List coaches with filters and search
// ---------------------------------------------------------------------------

router.get('/coaches', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
    const offset = (page - 1) * limit;

    let query = db('coach_profiles as cp')
      .join('users as u', 'u.id', 'cp.user_id')
      .select(
        'cp.id',
        'cp.user_id',
        'cp.display_name',
        'cp.is_active',
        'cp.is_verified',
        'cp.background_check_status',
        'cp.years_experience',
        'cp.total_sessions',
        'cp.location_city',
        'cp.location_state',
        'cp.created_at',
        'cp.updated_at',
        'u.email',
        'u.first_name',
        'u.last_name',
        'u.phone',
        'u.avatar_url',
      );

    // Filter by activation status
    if (status === 'active') {
      query = query.where('cp.is_active', true);
    } else if (status === 'pending') {
      query = query.where('cp.is_active', false);
    } else if (status === 'inactive') {
      query = query.where('cp.is_active', false);
    }

    // Search by display name or email
    if (search) {
      const searchTerm = `%${search}%`;
      query = query.where(function () {
        this.whereILike('cp.display_name', searchTerm)
          .orWhereILike('u.email', searchTerm)
          .orWhereILike('u.first_name', searchTerm)
          .orWhereILike('u.last_name', searchTerm);
      });
    }

    // Count total results before pagination
    const countQuery = query.clone().clearSelect().count('cp.id as count').first();
    const { count: total } = (await countQuery) as { count: string };

    // Fetch paginated results
    const coaches = await query
      .orderBy('cp.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    res.json({
      status: 'success',
      data: {
        coaches,
        pagination: {
          page,
          limit,
          total: Number(total),
          total_pages: Math.ceil(Number(total) / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// PATCH /admin/coaches/:id/approve -- Approve a coach profile
// ---------------------------------------------------------------------------

router.patch(
  '/coaches/:id/approve',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = req.params.id;

      const profile = await db('coach_profiles')
        .where('id', coachProfileId)
        .first();

      if (!profile) {
        throw new AppError('Coach profile not found', 404);
      }

      if (profile.is_active) {
        throw new AppError('Coach is already approved', 400);
      }

      const [updated] = await db('coach_profiles')
        .where('id', coachProfileId)
        .update({ is_active: true, updated_at: new Date() })
        .returning(['id', 'display_name', 'is_active', 'updated_at']);

      // Queue approval notification to the coach
      const coachUser = await db('users')
        .where('id', profile.user_id)
        .first();

      if (coachUser) {
        await queueEmail(
          coachUser.email,
          'Your CoachConnect Profile Has Been Approved!',
          `<h2>Congratulations, ${coachUser.first_name}!</h2>
           <p>Your coaching profile has been reviewed and approved. You are now visible to parents searching for coaches on CoachConnect.</p>
           <p>Here are some next steps to get started:</p>
           <ul>
             <li>Complete your weekly availability schedule</li>
             <li>Add your session types and pricing</li>
             <li>Upload a profile photo if you haven't already</li>
           </ul>
           <p>Welcome aboard!</p>
           <p>The CoachConnect Team</p>`,
        );
      }

      res.json({
        status: 'success',
        data: { coach: updated },
        message: 'Coach profile approved',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// PATCH /admin/coaches/:id/reject -- Reject a coach profile
// ---------------------------------------------------------------------------

router.patch(
  '/coaches/:id/reject',
  validate(rejectCoachSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = req.params.id;
      const { reason } = req.body;

      const profile = await db('coach_profiles')
        .where('id', coachProfileId)
        .first();

      if (!profile) {
        throw new AppError('Coach profile not found', 404);
      }

      const [updated] = await db('coach_profiles')
        .where('id', coachProfileId)
        .update({ is_active: false, updated_at: new Date() })
        .returning(['id', 'display_name', 'is_active', 'updated_at']);

      // Queue rejection notification to the coach
      const coachUser = await db('users')
        .where('id', profile.user_id)
        .first();

      if (coachUser) {
        await queueEmail(
          coachUser.email,
          'CoachConnect Profile Update',
          `<h2>Hi ${coachUser.first_name},</h2>
           <p>After reviewing your coaching profile, we were unable to approve it at this time.</p>
           <p><strong>Reason:</strong> ${reason}</p>
           <p>You may update your profile and resubmit for review. If you have questions, please contact our support team.</p>
           <p>The CoachConnect Team</p>`,
        );
      }

      res.json({
        status: 'success',
        data: { coach: updated },
        message: 'Coach profile rejected',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// GET /admin/reviews -- List reviews with optional status filter
// ---------------------------------------------------------------------------

router.get('/reviews', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as string | undefined;
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
    const offset = (page - 1) * limit;

    let query = db('reviews as r')
      .join('users as reviewer', 'reviewer.id', 'r.reviewer_user_id')
      .join('coach_profiles as cp', 'cp.id', 'r.coach_profile_id')
      .join('users as coach_user', 'coach_user.id', 'cp.user_id')
      .select(
        'r.id',
        'r.overall_rating',
        'r.sub_ratings',
        'r.text',
        'r.coach_response',
        'r.is_moderated',
        'r.created_at',
        'r.updated_at',
        'r.booking_id',
        'reviewer.first_name as reviewer_first_name',
        'reviewer.last_name as reviewer_last_name',
        'reviewer.email as reviewer_email',
        'cp.id as coach_profile_id',
        'cp.display_name as coach_display_name',
        'coach_user.email as coach_email',
      );

    // Filter by moderation status
    if (status === 'flagged') {
      query = query.where('r.is_moderated', true);
    } else if (status === 'pending') {
      query = query.where('r.is_moderated', false);
    }
    // 'all' or undefined returns everything

    // Count total
    const countQuery = query.clone().clearSelect().count('r.id as count').first();
    const { count: total } = (await countQuery) as { count: string };

    // Fetch paginated results, newest first
    const reviews = await query
      .orderBy('r.created_at', 'desc')
      .limit(limit)
      .offset(offset);

    res.json({
      status: 'success',
      data: {
        reviews: reviews.map((r) => ({
          ...r,
          overall_rating: Number(r.overall_rating),
          sub_ratings:
            typeof r.sub_ratings === 'string'
              ? JSON.parse(r.sub_ratings)
              : r.sub_ratings,
        })),
        pagination: {
          page,
          limit,
          total: Number(total),
          total_pages: Math.ceil(Number(total) / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// DELETE /admin/reviews/:id -- Hard delete a review and recalculate rating
// ---------------------------------------------------------------------------

router.delete(
  '/reviews/:id',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reviewId = req.params.id;

      const review = await db('reviews').where('id', reviewId).first();

      if (!review) {
        throw new AppError('Review not found', 404);
      }

      const coachProfileId = review.coach_profile_id;

      // Hard delete the review
      await db('reviews').where('id', reviewId).del();

      // Recalculate the coach's average rating from remaining reviews
      const [ratingResult] = await db('reviews')
        .where('coach_profile_id', coachProfileId)
        .select(
          db.raw('AVG(overall_rating) as avg_rating'),
          db.raw('COUNT(*) as review_count'),
        );

      const newAvgRating = ratingResult.avg_rating
        ? parseFloat(parseFloat(ratingResult.avg_rating).toFixed(1))
        : null;

      // Update the coach profile timestamp to reflect the change
      await db('coach_profiles')
        .where('id', coachProfileId)
        .update({ updated_at: new Date() });

      res.json({
        status: 'success',
        message: 'Review deleted',
        data: {
          coach_profile_id: coachProfileId,
          new_average_rating: newAvgRating,
          remaining_reviews: Number(ratingResult.review_count),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// GET /admin/bookings -- List all bookings with filters
// ---------------------------------------------------------------------------

router.get('/bookings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const statusFilter = req.query.status as string | undefined;
    const dateFrom = req.query.date_from as string | undefined;
    const dateTo = req.query.date_to as string | undefined;
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
    const offset = (page - 1) * limit;

    let query = db('bookings as b')
      .join('session_types as st', 'st.id', 'b.session_type_id')
      .join('coach_profiles as cp', 'cp.id', 'b.coach_profile_id')
      .join('users as coach_user', 'coach_user.id', 'cp.user_id')
      .join('users as client_user', 'client_user.id', 'b.client_user_id')
      .select(
        'b.id',
        'b.status',
        'b.scheduled_at',
        'b.duration_minutes',
        'b.price_cents',
        'b.platform_fee_cents',
        'b.coach_payout_cents',
        'b.payment_intent_id',
        'b.cancellation_reason',
        'b.notes',
        'b.created_at',
        'b.updated_at',
        'st.name as session_type_name',
        'st.is_virtual',
        'cp.id as coach_profile_id',
        'cp.display_name as coach_display_name',
        'coach_user.email as coach_email',
        'coach_user.first_name as coach_first_name',
        'coach_user.last_name as coach_last_name',
        'client_user.id as client_user_id',
        'client_user.email as client_email',
        'client_user.first_name as client_first_name',
        'client_user.last_name as client_last_name',
      );

    if (statusFilter) {
      query = query.where('b.status', statusFilter);
    }

    if (dateFrom) {
      if (isNaN(Date.parse(dateFrom))) {
        throw new AppError('Invalid date_from format. Use YYYY-MM-DD.', 400);
      }
      query = query.where('b.scheduled_at', '>=', dateFrom);
    }

    if (dateTo) {
      if (isNaN(Date.parse(dateTo))) {
        throw new AppError('Invalid date_to format. Use YYYY-MM-DD.', 400);
      }
      // Include the entire end date by adding one day
      const endDate = new Date(dateTo);
      endDate.setDate(endDate.getDate() + 1);
      query = query.where('b.scheduled_at', '<', endDate.toISOString());
    }

    // Count total
    const countQuery = query.clone().clearSelect().count('b.id as count').first();
    const { count: total } = (await countQuery) as { count: string };

    // Fetch paginated results
    const bookings = await query
      .orderBy('b.scheduled_at', 'desc')
      .limit(limit)
      .offset(offset);

    res.json({
      status: 'success',
      data: {
        bookings,
        pagination: {
          page,
          limit,
          total: Number(total),
          total_pages: Math.ceil(Number(total) / limit),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// GET /admin/sports -- List all sports with coach counts
// ---------------------------------------------------------------------------

router.get('/sports', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const sports = await db('sports as s')
      .leftJoin('coach_sports as cs', 'cs.sport_id', 's.id')
      .select(
        's.id',
        's.name',
        's.slug',
        's.icon_url',
        's.description',
        's.is_active',
        's.display_order',
        's.config_json',
        's.created_at',
      )
      .count('cs.id as coach_count')
      .groupBy('s.id')
      .orderBy('s.display_order', 'asc');

    res.json({
      status: 'success',
      data: {
        sports: sports.map((s) => ({
          ...s,
          coach_count: Number(s.coach_count),
          config_json:
            typeof s.config_json === 'string'
              ? JSON.parse(s.config_json)
              : s.config_json,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// PATCH /admin/sports/:id -- Update sport active status and display order
// ---------------------------------------------------------------------------

router.patch(
  '/sports/:id',
  validate(updateSportSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sportId = req.params.id;
      const { is_active, display_order } = req.body;

      const sport = await db('sports').where('id', sportId).first();

      if (!sport) {
        throw new AppError('Sport not found', 404);
      }

      const updates: Record<string, unknown> = {};

      if (is_active !== undefined) {
        updates.is_active = is_active;
      }

      if (display_order !== undefined) {
        updates.display_order = display_order;
      }

      if (Object.keys(updates).length === 0) {
        throw new AppError('No valid fields to update', 400);
      }

      const [updated] = await db('sports')
        .where('id', sportId)
        .update(updates)
        .returning([
          'id',
          'name',
          'slug',
          'is_active',
          'display_order',
          'created_at',
        ]);

      res.json({
        status: 'success',
        data: { sport: updated },
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
