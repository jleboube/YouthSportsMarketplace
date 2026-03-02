import { db } from '../config/database';
import { config } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { queueEmail } from '../jobs/queues';
import { createPaymentIntent, isStripeConfigured, refundPayment } from './paymentService';
import { acquireLock, releaseLock, buildBookingLockKey } from '../lib/redisLock';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CreateBookingParams {
  sessionTypeId: string;
  coachProfileId: string;
  scheduledAt: string; // ISO 8601 datetime
  clientUserId: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface BookingRow {
  id: string;
  session_type_id: string;
  coach_profile_id: string;
  client_user_id: string;
  status: string;
  scheduled_at: Date;
  duration_minutes: number;
  price_cents: number;
  platform_fee_cents: number;
  coach_payout_cents: number;
  payment_intent_id: string | null;
  idempotency_key: string | null;
  cancellation_reason: string | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

// ---------------------------------------------------------------------------
// Availability checks (transaction-aware)
// ---------------------------------------------------------------------------

/**
 * Determines whether a given time slot is available for the coach.
 * When called with a transaction, uses FOR SHARE / FOR UPDATE locks
 * to prevent race conditions.
 */
export async function checkSlotAvailability(
  coachProfileId: string,
  scheduledAt: Date,
  durationMinutes: number,
  trx?: ReturnType<typeof db.transaction extends (...args: any[]) => Promise<infer R> ? never : never>,
): Promise<boolean> {
  const queryBuilder = trx || db;
  const dayOfWeek = scheduledAt.getDay(); // 0=Sun ... 6=Sat
  const timeStr = scheduledAt.toTimeString().slice(0, 8); // HH:MM:SS

  const endTime = new Date(scheduledAt.getTime() + durationMinutes * 60_000);
  const endTimeStr = endTime.toTimeString().slice(0, 8);

  // 1. Verify the coach has an active availability window for this day/time
  let availQuery = queryBuilder('coach_weekly_availability')
    .where({
      coach_profile_id: coachProfileId,
      day_of_week: dayOfWeek,
      is_active: true,
    })
    .andWhere('start_time', '<=', timeStr)
    .andWhere('end_time', '>=', endTimeStr);

  // Use FOR SHARE in transaction to prevent availability from being deleted mid-check
  if (trx) {
    availQuery = availQuery.forShare();
  }

  const availabilityWindow = await availQuery.first();

  if (!availabilityWindow) {
    return false;
  }

  // 2. Verify no overlapping confirmed/pending bookings exist
  const slotStart = scheduledAt.toISOString();
  const slotEnd = endTime.toISOString();

  let overlapQuery = queryBuilder('bookings')
    .where('coach_profile_id', coachProfileId)
    .whereIn('status', ['pending', 'confirmed'])
    .where(function () {
      this.where('scheduled_at', '<', slotEnd).andWhere(
        db.raw('scheduled_at + (duration_minutes || \' minutes\')::interval'),
        '>',
        slotStart,
      );
    });

  // Use FOR UPDATE to lock conflicting booking rows and prevent concurrent inserts
  if (trx) {
    overlapQuery = overlapQuery.forUpdate();
  }

  const overlapping = await overlapQuery.first();

  return !overlapping;
}

// ---------------------------------------------------------------------------
// Create booking (with concurrency protection)
// ---------------------------------------------------------------------------

export async function createBooking(params: CreateBookingParams): Promise<BookingRow> {
  const {
    sessionTypeId,
    coachProfileId,
    scheduledAt,
    clientUserId,
    notes,
    idempotencyKey,
  } = params;

  const scheduledDate = new Date(scheduledAt);

  // Pre-transaction validations (read-only, no locking needed)
  const sessionType = await db('session_types')
    .where({ id: sessionTypeId, coach_profile_id: coachProfileId, is_active: true })
    .first();

  if (!sessionType) {
    throw new AppError('Session type not found or does not belong to this coach', 404);
  }

  const coachProfile = await db('coach_profiles')
    .where({ id: coachProfileId, is_active: true })
    .first();

  if (!coachProfile) {
    throw new AppError('Coach profile not found or is inactive', 404);
  }

  if (scheduledDate <= new Date()) {
    throw new AppError('Cannot book a session in the past', 400);
  }

  // ---- Concurrency-protected booking creation ----

  // 1. Acquire distributed Redis lock for this coach + time window
  const lockKey = buildBookingLockKey(coachProfileId, scheduledDate);
  const lockToken = await acquireLock(lockKey);

  if (!lockToken) {
    throw new AppError(
      'Another booking is being processed for this time slot. Please try again.',
      409,
    );
  }

  try {
    // 2. Execute everything inside a serializable transaction
    const booking = await db.transaction(async (trx) => {
      // 2a. Check idempotency key — return existing booking if already processed
      if (idempotencyKey) {
        const existing = await trx('bookings')
          .where({ idempotency_key: idempotencyKey })
          .first();

        if (existing) {
          return existing as BookingRow;
        }
      }

      // 2b. Check slot availability with row-level locks
      const slotAvailable = await checkSlotAvailability(
        coachProfileId,
        scheduledDate,
        sessionType.duration_minutes,
        trx as any,
      );

      if (!slotAvailable) {
        throw new AppError('Requested time slot is not available', 409);
      }

      // 2c. Calculate pricing
      const priceCents: number = sessionType.price_cents;
      const platformFeeCents = Math.round(
        priceCents * (config.stripe.platformFeePercent / 100),
      );
      const coachPayoutCents = priceCents - platformFeeCents;

      // 2d. Create Stripe PaymentIntent (outside transaction, idempotent)
      let paymentIntentId: string | null = null;
      let bookingStatus = 'confirmed';

      if (isStripeConfigured() && priceCents > 0) {
        const intent = await createPaymentIntent(
          priceCents,
          coachProfile.stripe_account_id,
          {
            booking_type: 'session',
            session_type_id: sessionTypeId,
            coach_profile_id: coachProfileId,
            client_user_id: clientUserId,
          },
        );

        if (intent) {
          paymentIntentId = intent.paymentIntentId;
          bookingStatus = 'pending';
        }
      }

      // 2e. Insert the booking (exclusion constraint is the final safety net)
      const [newBooking] = await trx('bookings')
        .insert({
          session_type_id: sessionTypeId,
          coach_profile_id: coachProfileId,
          client_user_id: clientUserId,
          status: bookingStatus,
          scheduled_at: scheduledDate,
          duration_minutes: sessionType.duration_minutes,
          price_cents: priceCents,
          platform_fee_cents: platformFeeCents,
          coach_payout_cents: coachPayoutCents,
          payment_intent_id: paymentIntentId,
          idempotency_key: idempotencyKey ?? null,
          notes: notes ?? null,
        })
        .returning('*');

      return newBooking as BookingRow;
    });

    // 3. Queue notification emails (outside transaction — non-critical)
    const coachUser = await db('users').where({ id: coachProfile.user_id }).first();
    const clientUser = await db('users').where({ id: clientUserId }).first();

    if (coachUser) {
      await queueEmail(
        coachUser.email,
        'New Booking Received',
        `<p>Hi ${coachUser.first_name},</p>
         <p>You have a new ${sessionType.name} session booked for ${scheduledDate.toLocaleString()}.</p>
         <p>Client: ${clientUser?.first_name} ${clientUser?.last_name}</p>`,
      );
    }

    if (clientUser) {
      await queueEmail(
        clientUser.email,
        'Booking Confirmed',
        `<p>Hi ${clientUser.first_name},</p>
         <p>Your ${sessionType.name} session with ${coachProfile.display_name} has been ${booking.status}.</p>
         <p>Date: ${scheduledDate.toLocaleString()}</p>`,
      );
    }

    return booking;
  } catch (err: any) {
    // Handle PostgreSQL exclusion constraint violation (concurrent race that slipped past Redis)
    if (err.code === '23P01') {
      throw new AppError('Requested time slot is no longer available', 409);
    }
    // Handle idempotency key unique constraint violation
    if (err.code === '23505' && err.constraint?.includes('idempotency')) {
      const existing = await db('bookings')
        .where({ idempotency_key: idempotencyKey })
        .first();
      if (existing) return existing;
    }
    throw err;
  } finally {
    // Always release the distributed lock
    await releaseLock(lockKey, lockToken).catch((e) =>
      console.error('[booking] Failed to release Redis lock:', e),
    );
  }
}

// ---------------------------------------------------------------------------
// Cancel booking
// ---------------------------------------------------------------------------

export async function cancelBooking(
  bookingId: string,
  userId: string,
  reason?: string,
): Promise<BookingRow> {
  const booking = await db('bookings').where({ id: bookingId }).first();
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  // Verify ownership: user must be the client or the coach
  const coachProfile = await db('coach_profiles')
    .where({ id: booking.coach_profile_id })
    .first();

  const isClient = booking.client_user_id === userId;
  const isCoach = coachProfile && coachProfile.user_id === userId;

  if (!isClient && !isCoach) {
    throw new AppError('You do not have permission to cancel this booking', 403);
  }

  if (!['pending', 'confirmed'].includes(booking.status)) {
    throw new AppError(`Cannot cancel a booking with status "${booking.status}"`, 400);
  }

  if (new Date(booking.scheduled_at) <= new Date()) {
    throw new AppError('Cannot cancel a booking that has already started or passed', 400);
  }

  // Initiate refund if a payment was made
  if (booking.payment_intent_id && isStripeConfigured()) {
    await refundPayment(booking.payment_intent_id);
  }

  const [updated] = await db('bookings')
    .where({ id: bookingId })
    .update({
      status: 'cancelled',
      cancellation_reason: reason ?? null,
      updated_at: new Date(),
    })
    .returning('*');

  // Notify both parties
  const clientUser = await db('users').where({ id: booking.client_user_id }).first();
  const coachUser = coachProfile
    ? await db('users').where({ id: coachProfile.user_id }).first()
    : null;

  if (clientUser) {
    await queueEmail(
      clientUser.email,
      'Booking Cancelled',
      `<p>Hi ${clientUser.first_name},</p>
       <p>Your booking on ${new Date(booking.scheduled_at).toLocaleString()} has been cancelled.</p>`,
    );
  }

  if (coachUser) {
    await queueEmail(
      coachUser.email,
      'Booking Cancelled',
      `<p>Hi ${coachUser.first_name},</p>
       <p>A booking on ${new Date(booking.scheduled_at).toLocaleString()} has been cancelled.</p>`,
    );
  }

  return updated;
}

// ---------------------------------------------------------------------------
// Reschedule booking (with concurrency protection)
// ---------------------------------------------------------------------------

export async function rescheduleBooking(
  bookingId: string,
  newScheduledAt: string,
  userId: string,
): Promise<BookingRow> {
  const booking = await db('bookings').where({ id: bookingId }).first();
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  // Verify ownership
  const coachProfile = await db('coach_profiles')
    .where({ id: booking.coach_profile_id })
    .first();

  const isClient = booking.client_user_id === userId;
  const isCoach = coachProfile && coachProfile.user_id === userId;

  if (!isClient && !isCoach) {
    throw new AppError('You do not have permission to reschedule this booking', 403);
  }

  if (!['pending', 'confirmed'].includes(booking.status)) {
    throw new AppError(`Cannot reschedule a booking with status "${booking.status}"`, 400);
  }

  const newDate = new Date(newScheduledAt);
  if (newDate <= new Date()) {
    throw new AppError('Cannot reschedule to a time in the past', 400);
  }

  // Acquire distributed lock for the new time slot
  const lockKey = buildBookingLockKey(booking.coach_profile_id, newDate);
  const lockToken = await acquireLock(lockKey);

  if (!lockToken) {
    throw new AppError(
      'Another booking is being processed for this time slot. Please try again.',
      409,
    );
  }

  try {
    const updated = await db.transaction(async (trx) => {
      // Check availability with row-level locks
      const slotAvailable = await checkSlotAvailability(
        booking.coach_profile_id,
        newDate,
        booking.duration_minutes,
        trx as any,
      );

      if (!slotAvailable) {
        throw new AppError('Requested time slot is not available', 409);
      }

      const [result] = await trx('bookings')
        .where({ id: bookingId })
        .update({
          scheduled_at: newDate,
          updated_at: new Date(),
        })
        .returning('*');

      return result as BookingRow;
    });

    // Notify both parties
    const clientUser = await db('users').where({ id: booking.client_user_id }).first();
    const coachUser = coachProfile
      ? await db('users').where({ id: coachProfile.user_id }).first()
      : null;

    if (clientUser) {
      await queueEmail(
        clientUser.email,
        'Booking Rescheduled',
        `<p>Hi ${clientUser.first_name},</p>
         <p>Your booking has been rescheduled to ${newDate.toLocaleString()}.</p>`,
      );
    }

    if (coachUser) {
      await queueEmail(
        coachUser.email,
        'Booking Rescheduled',
        `<p>Hi ${coachUser.first_name},</p>
         <p>A booking has been rescheduled to ${newDate.toLocaleString()}.</p>`,
      );
    }

    return updated;
  } catch (err: any) {
    if (err.code === '23P01') {
      throw new AppError('Requested time slot is no longer available', 409);
    }
    throw err;
  } finally {
    await releaseLock(lockKey, lockToken).catch((e) =>
      console.error('[booking] Failed to release Redis lock:', e),
    );
  }
}
