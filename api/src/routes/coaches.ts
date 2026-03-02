import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  searchCoaches,
  getCoachProfile,
} from '../services/coachService';
import { getGranularSlots } from '../services/availabilityService';

const router = Router();

// ---------------------------------------------------------------------------
// Validation Schemas
// ---------------------------------------------------------------------------

const updateProfileSchema = z.object({
  display_name: z
    .string()
    .min(1, 'Display name is required')
    .max(150, 'Display name must not exceed 150 characters')
    .optional(),
  bio: z.string().max(5000, 'Bio must not exceed 5000 characters').optional(),
  years_experience: z
    .number()
    .int()
    .min(0, 'Years of experience must be non-negative')
    .max(100, 'Years of experience seems unrealistic')
    .optional(),
  service_radius_miles: z
    .number()
    .int()
    .min(1, 'Service radius must be at least 1 mile')
    .max(500, 'Service radius must not exceed 500 miles')
    .optional(),
  location_address: z.string().max(500).optional(),
  location_city: z.string().max(100).optional(),
  location_state: z.string().max(50).optional(),
  location_zip: z.string().max(20).optional(),
  location_lat: z.number().min(-90).max(90).optional(),
  location_lng: z.number().min(-180).max(180).optional(),
});

const createSessionTypeSchema = z.object({
  name: z
    .string()
    .min(1, 'Session type name is required')
    .max(200, 'Name must not exceed 200 characters'),
  description: z.string().max(2000, 'Description must not exceed 2000 characters').optional(),
  sport_id: z.string().uuid('Invalid sport ID'),
  duration_minutes: z
    .number()
    .int()
    .min(15, 'Duration must be at least 15 minutes')
    .max(480, 'Duration must not exceed 8 hours'),
  price_cents: z
    .number()
    .int()
    .min(100, 'Price must be at least $1.00')
    .max(100000, 'Price must not exceed $1,000.00'),
  capacity: z
    .number()
    .int()
    .min(1, 'Capacity must be at least 1')
    .max(50, 'Capacity must not exceed 50')
    .default(1),
  is_virtual: z.boolean().default(false),
});

const updateSessionTypeSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
  duration_minutes: z.number().int().min(15).max(480).optional(),
  price_cents: z.number().int().min(100).max(100000).optional(),
  capacity: z.number().int().min(1).max(50).optional(),
  is_virtual: z.boolean().optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Resolves the coach_profiles.id for the currently authenticated coach user.
 * Throws 404 if no profile exists for this user.
 */
async function resolveCoachProfileId(userId: string): Promise<string> {
  const profile = await db('coach_profiles')
    .where('user_id', userId)
    .select('id')
    .first();

  if (!profile) {
    throw new AppError('Coach profile not found. Complete onboarding first.', 404);
  }

  return profile.id;
}

// ---------------------------------------------------------------------------
// Coach Onboarding
// ---------------------------------------------------------------------------

/**
 * POST /coaches/onboarding
 * Full onboarding flow: creates coach_profiles, coach_sports, session_types,
 * and coach_weekly_availability rows in a single transaction.
 */
router.post(
  '/onboarding',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.userId;

      // Check if coach profile already exists
      const existingProfile = await db('coach_profiles')
        .where('user_id', userId)
        .first();

      if (existingProfile) {
        throw new AppError('Coach profile already exists. Use PUT /coaches/profile to update.', 409);
      }

      const {
        displayName,
        bio,
        experience,
        sports: sportsData,
        sessionTypes: sessionTypesData,
        availability,
        location,
      } = req.body;

      if (!displayName || !bio) {
        throw new AppError('Display name and bio are required', 400);
      }

      // Geocode from city/state/zip (simple US geocoding fallback)
      let lat = 37.7749; // default to SF
      let lng = -122.4194;

      // Try to get coordinates from the location
      if (location?.zipCode) {
        // Use a basic lookup for known zip codes, otherwise default
        const zipLookup: Record<string, [number, number]> = {
          '47708': [37.9716, -87.5711], // Evansville
          '47714': [37.9571, -87.5305],
          '47715': [37.9778, -87.4906],
          '78701': [30.2672, -97.7431], // Austin
          '10001': [40.7484, -73.9967], // NYC
          '90210': [34.0901, -118.4065], // Beverly Hills
          '60601': [41.8819, -87.6278], // Chicago
          '33101': [25.7617, -80.1918], // Miami
          '30301': [33.7490, -84.3880], // Atlanta
          '75201': [32.7767, -96.7970], // Dallas
        };
        const coords = zipLookup[location.zipCode];
        if (coords) {
          [lat, lng] = coords;
        }
      }

      await db.transaction(async (trx) => {
        // 1. Create coach profile
        const [profile] = await trx('coach_profiles')
          .insert({
            user_id: userId,
            display_name: displayName,
            bio,
            years_experience: experience || 0,
            service_radius_miles: location?.serviceRadius || 25,
            location_address: location?.address || null,
            location_city: location?.city || null,
            location_state: location?.state || null,
            location_zip: location?.zipCode || null,
            location: trx.raw(
              'ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography',
              [lng, lat],
            ),
            scheduling_mode: 'native',
            background_check_status: 'pending',
            is_active: false, // needs admin approval
            is_verified: false,
          })
          .returning('*');

        // 2. Create coach_sports entries
        if (Array.isArray(sportsData) && sportsData.length > 0) {
          for (const sportEntry of sportsData) {
            // Look up the sport by name
            const sport = await trx('sports')
              .whereILike('name', sportEntry.sportName || 'Baseball')
              .first();

            if (sport) {
              const expLevels = sportEntry.skillLevel
                ? [sportEntry.skillLevel]
                : ['all_levels'];
              const ageGrps = sportEntry.ageGroups || [];
              await trx('coach_sports').insert({
                coach_profile_id: profile.id,
                sport_id: sport.id,
                experience_levels: trx.raw('?::text[]', [
                  `{${expLevels.join(',')}}`,
                ]),
                age_groups: trx.raw('?::text[]', [
                  `{${ageGrps.join(',')}}`,
                ]),
              });
            }
          }
        }

        // 3. Create session types
        if (Array.isArray(sessionTypesData) && sessionTypesData.length > 0) {
          // Find the first active sport to associate session types with
          const defaultSport = await trx('sports')
            .where('is_active', true)
            .orderBy('display_order', 'asc')
            .first();

          if (!defaultSport) {
            throw new AppError('No active sports found. Contact support.', 500);
          }

          for (const st of sessionTypesData) {
            if (st.name && st.price && st.duration) {
              await trx('session_types').insert({
                coach_profile_id: profile.id,
                sport_id: defaultSport.id,
                name: st.name,
                description: st.description || null,
                duration_minutes: st.duration,
                price_cents: Math.round(st.price * 100),
                capacity: st.maxParticipants || 1,
                is_active: true,
              });
            }
          }
        }

        // 4. Create weekly availability
        if (availability && typeof availability === 'object') {
          const dayMap: Record<string, number> = {
            sunday: 0,
            monday: 1,
            tuesday: 2,
            wednesday: 3,
            thursday: 4,
            friday: 5,
            saturday: 6,
          };

          for (const [dayName, dayNum] of Object.entries(dayMap)) {
            const slots = availability[dayName];
            if (Array.isArray(slots) && slots.length > 0) {
              for (const slot of slots) {
                if (slot.start && slot.end) {
                  await trx('coach_weekly_availability').insert({
                    coach_profile_id: profile.id,
                    day_of_week: dayNum,
                    start_time: slot.start,
                    end_time: slot.end,
                    is_active: true,
                  });
                }
              }
            }
          }
        }

        res.status(201).json({
          status: 'success',
          data: { profile },
          message:
            'Onboarding complete! Your profile is pending admin approval. You will be notified once approved.',
        });
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Public Routes
// ---------------------------------------------------------------------------

/**
 * GET /coaches/search
 * Search for coaches with geospatial, sport, skill, price, and rating filters.
 * PostGIS-powered distance calculations when lat/lng are provided.
 */
router.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      lat,
      lng,
      radius,
      sport,
      skill,
      min_price,
      max_price,
      min_rating,
      experience_level,
      age_group,
      session_type,
      availability_day,
      sort,
      page,
      limit,
    } = req.query;

    const result = await searchCoaches({
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
      radius: radius ? Number(radius) : undefined,
      sport: sport as string | undefined,
      skill: skill as string | undefined,
      min_price: min_price ? Number(min_price) : undefined,
      max_price: max_price ? Number(max_price) : undefined,
      min_rating: min_rating ? Number(min_rating) : undefined,
      experience_level: experience_level as string | undefined,
      age_group: age_group as string | undefined,
      session_type: session_type as string | undefined,
      availability_day: availability_day !== undefined ? Number(availability_day) : undefined,
      sort: sort as 'relevance' | 'distance' | 'rating' | 'price' | undefined,
      page: page ? Number(page) : undefined,
      limit: limit ? Math.min(Number(limit), 100) : undefined,
    });

    res.json({
      status: 'success',
      data: {
        coaches: result.coaches,
        pagination: {
          page: page ? Number(page) : 1,
          limit: limit ? Math.min(Number(limit), 100) : 20,
          total: result.total,
          total_pages: Math.ceil(result.total / (limit ? Math.min(Number(limit), 100) : 20)),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /coaches/:id
 * Full coach profile with all associated data.
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const profile = await getCoachProfile(req.params.id);

    res.json({
      status: 'success',
      data: { coach: profile },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /coaches/:id/availability
 * Returns availability slots for a date range, falling back to weekly schedule
 * when cached entries are absent.
 */
router.get('/:id/availability', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const coachProfileId = req.params.id;

    // Verify coach exists
    const coach = await db('coach_profiles').where('id', coachProfileId).first();
    if (!coach) {
      throw new AppError('Coach not found', 404);
    }

    // Default to the next 14 days if no dates provided
    const today = new Date();
    const twoWeeksOut = new Date(today);
    twoWeeksOut.setDate(twoWeeksOut.getDate() + 14);

    const startDate =
      (req.query.start_date as string) || today.toISOString().slice(0, 10);
    const endDate =
      (req.query.end_date as string) || twoWeeksOut.toISOString().slice(0, 10);
    const duration = req.query.duration
      ? parseInt(req.query.duration as string, 10)
      : undefined;

    // Basic date validation
    if (isNaN(Date.parse(startDate)) || isNaN(Date.parse(endDate))) {
      throw new AppError('Invalid date format. Use YYYY-MM-DD.', 400);
    }

    if (new Date(startDate) > new Date(endDate)) {
      throw new AppError('start_date must be before end_date', 400);
    }

    const availability = await getGranularSlots(
      coachProfileId,
      startDate,
      endDate,
      duration,
    );

    res.json({
      status: 'success',
      data: { availability },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /coaches/:id/reviews
 * Paginated reviews for a coach with reviewer info and coach responses.
 */
router.get('/:id/reviews', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const coachProfileId = req.params.id;
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Math.min(Number(req.query.limit), 50) : 10;
    const sort = (req.query.sort as string) || 'newest';
    const offset = (page - 1) * limit;

    // Verify coach exists
    const coach = await db('coach_profiles').where('id', coachProfileId).first();
    if (!coach) {
      throw new AppError('Coach not found', 404);
    }

    let orderClause: string;
    switch (sort) {
      case 'oldest':
        orderClause = 'r.created_at ASC';
        break;
      case 'highest':
        orderClause = 'r.overall_rating DESC, r.created_at DESC';
        break;
      case 'lowest':
        orderClause = 'r.overall_rating ASC, r.created_at DESC';
        break;
      case 'newest':
      default:
        orderClause = 'r.created_at DESC';
        break;
    }

    const [{ count: total }] = await db('reviews')
      .where('coach_profile_id', coachProfileId)
      .count('* as count');

    const reviews = await db('reviews as r')
      .join('users as u', 'u.id', 'r.reviewer_user_id')
      .where('r.coach_profile_id', coachProfileId)
      .select(
        'r.id',
        'r.overall_rating',
        'r.sub_ratings',
        'r.text',
        'r.coach_response',
        'r.created_at',
        'u.first_name as reviewer_first_name',
        'u.last_name as reviewer_last_name',
        'u.avatar_url as reviewer_avatar_url',
      )
      .orderByRaw(orderClause)
      .offset(offset)
      .limit(limit);

    res.json({
      status: 'success',
      data: {
        reviews: reviews.map((r) => ({
          id: r.id,
          overall_rating: Number(r.overall_rating),
          sub_ratings: typeof r.sub_ratings === 'string' ? JSON.parse(r.sub_ratings) : r.sub_ratings,
          text: r.text,
          coach_response: r.coach_response,
          reviewer: {
            first_name: r.reviewer_first_name,
            last_name: r.reviewer_last_name,
            avatar_url: r.reviewer_avatar_url,
          },
          created_at: r.created_at,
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
// Authenticated Coach Routes
// ---------------------------------------------------------------------------

/**
 * PUT /coaches/profile
 * Update the authenticated coach's profile. Handles PostGIS location update
 * when lat/lng are provided.
 */
router.put(
  '/profile',
  authenticate,
  requireRole('coach'),
  validate(updateProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);

      const {
        display_name,
        bio,
        years_experience,
        service_radius_miles,
        location_address,
        location_city,
        location_state,
        location_zip,
        location_lat,
        location_lng,
      } = req.body;

      // Build update payload, only including provided fields
      const updates: Record<string, unknown> = { updated_at: new Date() };

      if (display_name !== undefined) updates.display_name = display_name;
      if (bio !== undefined) updates.bio = bio;
      if (years_experience !== undefined) updates.years_experience = years_experience;
      if (service_radius_miles !== undefined) updates.service_radius_miles = service_radius_miles;
      if (location_address !== undefined) updates.location_address = location_address;
      if (location_city !== undefined) updates.location_city = location_city;
      if (location_state !== undefined) updates.location_state = location_state;
      if (location_zip !== undefined) updates.location_zip = location_zip;

      // Update geography column when coordinates are provided
      if (location_lat !== undefined && location_lng !== undefined) {
        updates.location = db.raw(
          'ST_SetSRID(ST_MakePoint(?, ?), 4326)::geography',
          [location_lng, location_lat],
        );
      }

      const [updated] = await db('coach_profiles')
        .where('id', coachProfileId)
        .update(updates)
        .returning([
          'id',
          'display_name',
          'bio',
          'years_experience',
          'service_radius_miles',
          'location_address',
          'location_city',
          'location_state',
          'location_zip',
          'is_active',
          'is_verified',
          'updated_at',
        ]);

      res.json({
        status: 'success',
        data: { profile: updated },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /coaches/dashboard
 * Coach dashboard with upcoming bookings, earnings summary, recent reviews,
 * and booking statistics.
 */
router.get(
  '/dashboard',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);

      // Upcoming bookings (next 7 days)
      const now = new Date();
      const nextWeek = new Date(now);
      nextWeek.setDate(nextWeek.getDate() + 7);

      const upcomingBookings = await db('bookings as b')
        .join('session_types as st', 'st.id', 'b.session_type_id')
        .join('users as u', 'u.id', 'b.client_user_id')
        .where('b.coach_profile_id', coachProfileId)
        .whereIn('b.status', ['pending', 'confirmed'])
        .andWhere('b.scheduled_at', '>=', now.toISOString())
        .andWhere('b.scheduled_at', '<=', nextWeek.toISOString())
        .select(
          'b.id',
          'b.status',
          'b.scheduled_at',
          'b.duration_minutes',
          'b.price_cents',
          'st.name as session_type_name',
          'u.first_name as client_first_name',
          'u.last_name as client_last_name',
        )
        .orderBy('b.scheduled_at', 'asc');

      // Earnings summary
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      startOfWeek.setHours(0, 0, 0, 0);

      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const earningsThisWeek = await db('bookings')
        .where('coach_profile_id', coachProfileId)
        .andWhere('status', 'completed')
        .andWhere('scheduled_at', '>=', startOfWeek.toISOString())
        .sum('coach_payout_cents as total')
        .first();

      const earningsThisMonth = await db('bookings')
        .where('coach_profile_id', coachProfileId)
        .andWhere('status', 'completed')
        .andWhere('scheduled_at', '>=', startOfMonth.toISOString())
        .sum('coach_payout_cents as total')
        .first();

      const earningsAllTime = await db('bookings')
        .where('coach_profile_id', coachProfileId)
        .andWhere('status', 'completed')
        .sum('coach_payout_cents as total')
        .first();

      // Recent reviews (last 5)
      const recentReviews = await db('reviews as r')
        .join('users as u', 'u.id', 'r.reviewer_user_id')
        .where('r.coach_profile_id', coachProfileId)
        .select(
          'r.id',
          'r.overall_rating',
          'r.text',
          'r.created_at',
          'u.first_name as reviewer_first_name',
          'u.last_name as reviewer_last_name',
        )
        .orderBy('r.created_at', 'desc')
        .limit(5);

      // Booking statistics
      const bookingStats = await db('bookings')
        .where('coach_profile_id', coachProfileId)
        .select(
          db.raw('COUNT(*)::int as total'),
          db.raw("COUNT(*) FILTER (WHERE status = 'completed')::int as completed"),
          db.raw("COUNT(*) FILTER (WHERE status = 'cancelled')::int as cancelled"),
        )
        .first();

      const total = bookingStats?.total || 0;
      const completed = bookingStats?.completed || 0;
      const completionRate = total > 0 ? Number(((completed / total) * 100).toFixed(1)) : 100;

      res.json({
        status: 'success',
        data: {
          upcoming_bookings: upcomingBookings,
          earnings: {
            this_week: Number(earningsThisWeek?.total) || 0,
            this_month: Number(earningsThisMonth?.total) || 0,
            all_time: Number(earningsAllTime?.total) || 0,
          },
          recent_reviews: recentReviews.map((r) => ({
            id: r.id,
            overall_rating: Number(r.overall_rating),
            text: r.text,
            reviewer_name: `${r.reviewer_first_name} ${r.reviewer_last_name}`,
            created_at: r.created_at,
          })),
          profile_views: 0,
          booking_stats: {
            total,
            completed,
            cancelled: bookingStats?.cancelled || 0,
            completion_rate: completionRate,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /coaches/session-types
 * List all session types for the authenticated coach.
 */
router.get(
  '/session-types',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);

      const sessionTypes = await db('session_types as st')
        .join('sports as s', 's.id', 'st.sport_id')
        .where('st.coach_profile_id', coachProfileId)
        .select(
          'st.id',
          'st.name',
          'st.description',
          'st.sport_id',
          's.name as sport_name',
          'st.duration_minutes',
          'st.price_cents',
          'st.capacity',
          'st.is_virtual',
          'st.is_active',
          'st.created_at',
          'st.updated_at',
        )
        .orderBy('st.created_at', 'asc');

      res.json({
        status: 'success',
        data: { session_types: sessionTypes },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /coaches/session-types
 * Create a new session type for the authenticated coach.
 */
router.post(
  '/session-types',
  authenticate,
  requireRole('coach'),
  validate(createSessionTypeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);

      const { name, description, sport_id, duration_minutes, price_cents, capacity, is_virtual } =
        req.body;

      // Verify the sport exists and is active
      const sport = await db('sports')
        .where({ id: sport_id, is_active: true })
        .first();

      if (!sport) {
        throw new AppError('Sport not found or is not active', 404);
      }

      const [sessionType] = await db('session_types')
        .insert({
          coach_profile_id: coachProfileId,
          sport_id,
          name,
          description: description || null,
          duration_minutes,
          price_cents,
          capacity,
          is_virtual,
          is_active: true,
        })
        .returning([
          'id',
          'name',
          'description',
          'sport_id',
          'duration_minutes',
          'price_cents',
          'capacity',
          'is_virtual',
          'is_active',
          'created_at',
        ]);

      res.status(201).json({
        status: 'success',
        data: { session_type: sessionType },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /coaches/session-types/:sessionTypeId
 * Update an existing session type. Verifies ownership.
 */
router.put(
  '/session-types/:sessionTypeId',
  authenticate,
  requireRole('coach'),
  validate(updateSessionTypeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);
      const { sessionTypeId } = req.params;

      // Verify ownership
      const existing = await db('session_types')
        .where({ id: sessionTypeId, coach_profile_id: coachProfileId })
        .first();

      if (!existing) {
        throw new AppError('Session type not found or not owned by you', 404);
      }

      const updates: Record<string, unknown> = { updated_at: new Date() };
      const fields = ['name', 'description', 'duration_minutes', 'price_cents', 'capacity', 'is_virtual'];

      for (const field of fields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      const [updated] = await db('session_types')
        .where('id', sessionTypeId)
        .update(updates)
        .returning([
          'id',
          'name',
          'description',
          'sport_id',
          'duration_minutes',
          'price_cents',
          'capacity',
          'is_virtual',
          'is_active',
          'updated_at',
        ]);

      res.json({
        status: 'success',
        data: { session_type: updated },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /coaches/session-types/:sessionTypeId
 * Soft-deletes a session type by setting is_active = false.
 */
router.delete(
  '/session-types/:sessionTypeId',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);
      const { sessionTypeId } = req.params;

      const existing = await db('session_types')
        .where({ id: sessionTypeId, coach_profile_id: coachProfileId })
        .first();

      if (!existing) {
        throw new AppError('Session type not found or not owned by you', 404);
      }

      await db('session_types')
        .where('id', sessionTypeId)
        .update({ is_active: false, updated_at: new Date() });

      res.json({
        status: 'success',
        message: 'Session type deactivated',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
