import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { db } from '../config/database';
import { authenticate, requireRole } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { AppError } from '../middleware/errorHandler';
import {
  getGranularSlots,
  getWeeklyAvailability,
  updateWeeklyAvailability,
  getCoachExceptions,
  addException,
  removeException,
} from '../services/availabilityService';

const router = Router();

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

const weeklyScheduleSchema = z.record(
  z.enum(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']),
  z.array(
    z.object({
      start: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM format'),
      end: z.string().regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM format'),
    }),
  ),
);

const addExceptionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format'),
  is_available: z.boolean().default(false),
  start_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM format')
    .optional(),
  end_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM format')
    .optional(),
  reason: z.string().max(255).optional(),
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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
// Coach: GET /availability/me/weekly
// Returns current weekly schedule for the authenticated coach
// NOTE: /me/* routes MUST be defined before /:coachProfileId to prevent
// Express from matching "me" as a coachProfileId parameter.
// ---------------------------------------------------------------------------

router.get(
  '/me/weekly',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);
      const schedule = await getWeeklyAvailability(coachProfileId);

      res.json({
        status: 'success',
        data: { schedule },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Coach: PUT /availability/me/weekly
// Replace entire weekly schedule
// ---------------------------------------------------------------------------

router.put(
  '/me/weekly',
  authenticate,
  requireRole('coach'),
  validate(weeklyScheduleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);
      await updateWeeklyAvailability(coachProfileId, req.body);

      const schedule = await getWeeklyAvailability(coachProfileId);

      res.json({
        status: 'success',
        data: { schedule },
        message: 'Weekly availability updated',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Coach: GET /availability/me/exceptions
// List exception dates for the authenticated coach
// ---------------------------------------------------------------------------

router.get(
  '/me/exceptions',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);
      const startDate = req.query.start as string | undefined;
      const endDate = req.query.end as string | undefined;

      const exceptions = await getCoachExceptions(
        coachProfileId,
        startDate,
        endDate,
      );

      res.json({
        status: 'success',
        data: { exceptions },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Coach: POST /availability/me/exceptions
// Add an exception date (day off or override availability)
// ---------------------------------------------------------------------------

router.post(
  '/me/exceptions',
  authenticate,
  requireRole('coach'),
  validate(addExceptionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);
      const { date, is_available, start_time, end_time, reason } = req.body;

      // Validate time range consistency
      if (start_time && !end_time) {
        throw new AppError('end_time is required when start_time is provided', 400);
      }
      if (!start_time && end_time) {
        throw new AppError('start_time is required when end_time is provided', 400);
      }
      if (start_time && end_time && start_time >= end_time) {
        throw new AppError('start_time must be before end_time', 400);
      }

      const exception = await addException(
        coachProfileId,
        date,
        is_available,
        start_time,
        end_time,
        reason,
      );

      res.status(201).json({
        status: 'success',
        data: { exception },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Coach: DELETE /availability/me/exceptions/:id
// Remove an exception date
// ---------------------------------------------------------------------------

router.delete(
  '/me/exceptions/:id',
  authenticate,
  requireRole('coach'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const coachProfileId = await resolveCoachProfileId(req.user!.userId);
      await removeException(req.params.id, coachProfileId);

      res.json({
        status: 'success',
        message: 'Exception removed',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ---------------------------------------------------------------------------
// Public: GET /availability/:coachProfileId
// Returns granular bookable time slots for a date range
// IMPORTANT: This parameterized route must be LAST to avoid catching /me/*
// ---------------------------------------------------------------------------

router.get(
  '/:coachProfileId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { coachProfileId } = req.params;

      // Verify coach exists
      const coach = await db('coach_profiles').where('id', coachProfileId).first();
      if (!coach) {
        throw new AppError('Coach not found', 404);
      }

      // Default to the next 14 days
      const today = new Date();
      const twoWeeksOut = new Date(today);
      twoWeeksOut.setDate(twoWeeksOut.getDate() + 14);

      const startDate =
        (req.query.start as string) || today.toISOString().slice(0, 10);
      const endDate =
        (req.query.end as string) || twoWeeksOut.toISOString().slice(0, 10);
      const duration = req.query.duration
        ? parseInt(req.query.duration as string, 10)
        : undefined;

      // Validate dates
      if (isNaN(Date.parse(startDate)) || isNaN(Date.parse(endDate))) {
        throw new AppError('Invalid date format. Use YYYY-MM-DD.', 400);
      }

      if (new Date(startDate) > new Date(endDate)) {
        throw new AppError('start must be before end', 400);
      }

      // Cap range to 60 days to prevent abuse
      const daysDiff =
        (new Date(endDate).getTime() - new Date(startDate).getTime()) /
        (1000 * 60 * 60 * 24);
      if (daysDiff > 60) {
        throw new AppError('Date range must not exceed 60 days', 400);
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
  },
);

export default router;
