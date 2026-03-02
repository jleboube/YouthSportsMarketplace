import { db } from '../config/database';
import { AppError } from '../middleware/errorHandler';

// ---------------------------------------------------------------------------
// Shared types for all scheduling adapters
// ---------------------------------------------------------------------------

export interface TimeSlot {
  start: Date;
  end: Date;
}

export interface AvailabilitySlot {
  start: Date;
  end: Date;
  available: boolean;
}

export interface ClientInfo {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface BookingResult {
  bookingId: string;
  externalBookingId?: string;
  status: string;
  scheduledAt: Date;
  durationMinutes: number;
}

export interface SessionTypeInfo {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
  isVirtual: boolean;
  capacity: number;
}

// ---------------------------------------------------------------------------
// Adapter interface
// ---------------------------------------------------------------------------

export interface SchedulingAdapter {
  getAvailability(
    coachId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<AvailabilitySlot[]>;

  createBooking(
    coachId: string,
    slot: TimeSlot,
    clientInfo: ClientInfo,
  ): Promise<BookingResult>;

  cancelBooking(bookingId: string): Promise<boolean>;

  rescheduleBooking(
    bookingId: string,
    newSlot: TimeSlot,
  ): Promise<BookingResult>;

  getSessionTypes(coachId: string): Promise<SessionTypeInfo[]>;
}

// ---------------------------------------------------------------------------
// Native adapter -- manages availability and bookings directly in Postgres
// ---------------------------------------------------------------------------

export class NativeSchedulingAdapter implements SchedulingAdapter {
  /**
   * Reads the coach's weekly availability windows, generates concrete time
   * slots for the requested date range, and marks any slots that already
   * have bookings as unavailable.
   */
  async getAvailability(
    coachId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<AvailabilitySlot[]> {
    // Fetch weekly patterns
    const windows = await db('coach_weekly_availability')
      .where({ coach_profile_id: coachId, is_active: true })
      .orderBy('day_of_week')
      .orderBy('start_time');

    if (windows.length === 0) return [];

    // Determine the default session length (smallest active session type)
    const shortestSession = await db('session_types')
      .where({ coach_profile_id: coachId, is_active: true })
      .orderBy('duration_minutes', 'asc')
      .first();

    const slotDuration = shortestSession?.duration_minutes ?? 60;

    // Fetch existing bookings in the range to mark slots as occupied
    const existingBookings = await db('bookings')
      .where('coach_profile_id', coachId)
      .whereIn('status', ['pending', 'confirmed'])
      .where('scheduled_at', '>=', startDate.toISOString())
      .where('scheduled_at', '<=', endDate.toISOString());

    // Build slots day by day
    const slots: AvailabilitySlot[] = [];
    const cursor = new Date(startDate);
    cursor.setHours(0, 0, 0, 0);

    while (cursor <= endDate) {
      const dayOfWeek = cursor.getDay();
      const dayWindows = windows.filter(
        (w: { day_of_week: number }) => w.day_of_week === dayOfWeek,
      );

      for (const window of dayWindows) {
        const [startH, startM] = (window.start_time as string).split(':').map(Number);
        const [endH, endM] = (window.end_time as string).split(':').map(Number);

        const windowStart = new Date(cursor);
        windowStart.setHours(startH, startM, 0, 0);

        const windowEnd = new Date(cursor);
        windowEnd.setHours(endH, endM, 0, 0);

        // Generate slots within this window
        const slotStart = new Date(windowStart);
        while (slotStart.getTime() + slotDuration * 60_000 <= windowEnd.getTime()) {
          const slotEnd = new Date(slotStart.getTime() + slotDuration * 60_000);

          // Check for overlapping bookings
          const isOccupied = existingBookings.some((b: BookingRow) => {
            const bStart = new Date(b.scheduled_at).getTime();
            const bEnd = bStart + b.duration_minutes * 60_000;
            return slotStart.getTime() < bEnd && slotEnd.getTime() > bStart;
          });

          slots.push({
            start: new Date(slotStart),
            end: new Date(slotEnd),
            available: !isOccupied,
          });

          slotStart.setTime(slotStart.getTime() + slotDuration * 60_000);
        }
      }

      cursor.setDate(cursor.getDate() + 1);
    }

    return slots;
  }

  async createBooking(
    coachId: string,
    slot: TimeSlot,
    clientInfo: ClientInfo,
  ): Promise<BookingResult> {
    // Find a suitable session type that matches the duration
    const durationMinutes = Math.round(
      (slot.end.getTime() - slot.start.getTime()) / 60_000,
    );

    const sessionType = await db('session_types')
      .where({ coach_profile_id: coachId, is_active: true, duration_minutes: durationMinutes })
      .first();

    if (!sessionType) {
      throw new AppError(
        'No active session type found for this duration',
        400,
      );
    }

    const [booking] = await db('bookings')
      .insert({
        session_type_id: sessionType.id,
        coach_profile_id: coachId,
        client_user_id: clientInfo.userId,
        status: 'confirmed',
        scheduled_at: slot.start,
        duration_minutes: durationMinutes,
        price_cents: sessionType.price_cents,
        platform_fee_cents: 0,
        coach_payout_cents: sessionType.price_cents,
      })
      .returning('*');

    return {
      bookingId: booking.id,
      status: booking.status,
      scheduledAt: booking.scheduled_at,
      durationMinutes: booking.duration_minutes,
    };
  }

  async cancelBooking(bookingId: string): Promise<boolean> {
    const updated = await db('bookings')
      .where({ id: bookingId })
      .whereIn('status', ['pending', 'confirmed'])
      .update({ status: 'cancelled', updated_at: new Date() });

    return updated > 0;
  }

  async rescheduleBooking(
    bookingId: string,
    newSlot: TimeSlot,
  ): Promise<BookingResult> {
    const booking = await db('bookings').where({ id: bookingId }).first();
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    const [updated] = await db('bookings')
      .where({ id: bookingId })
      .update({
        scheduled_at: newSlot.start,
        updated_at: new Date(),
      })
      .returning('*');

    return {
      bookingId: updated.id,
      status: updated.status,
      scheduledAt: updated.scheduled_at,
      durationMinutes: updated.duration_minutes,
    };
  }

  async getSessionTypes(coachId: string): Promise<SessionTypeInfo[]> {
    const rows = await db('session_types')
      .where({ coach_profile_id: coachId, is_active: true })
      .orderBy('price_cents', 'asc');

    return rows.map((r: SessionTypeRow) => ({
      id: r.id,
      name: r.name,
      durationMinutes: r.duration_minutes,
      priceCents: r.price_cents,
      isVirtual: r.is_virtual,
      capacity: r.capacity,
    }));
  }
}

// ---------------------------------------------------------------------------
// External adapter stub -- future integration with Calendly, Acuity, etc.
// ---------------------------------------------------------------------------

export class ExternalSchedulingAdapter implements SchedulingAdapter {
  private platform: string;

  constructor(platform: string) {
    this.platform = platform;
  }

  async getAvailability(
    _coachId: string,
    _startDate: Date,
    _endDate: Date,
  ): Promise<AvailabilitySlot[]> {
    throw new AppError(
      `External scheduling via ${this.platform} is not yet configured`,
      501,
    );
  }

  async createBooking(
    _coachId: string,
    _slot: TimeSlot,
    _clientInfo: ClientInfo,
  ): Promise<BookingResult> {
    throw new AppError(
      `External scheduling via ${this.platform} is not yet configured`,
      501,
    );
  }

  async cancelBooking(_bookingId: string): Promise<boolean> {
    throw new AppError(
      `External scheduling via ${this.platform} is not yet configured`,
      501,
    );
  }

  async rescheduleBooking(
    _bookingId: string,
    _newSlot: TimeSlot,
  ): Promise<BookingResult> {
    throw new AppError(
      `External scheduling via ${this.platform} is not yet configured`,
      501,
    );
  }

  async getSessionTypes(_coachId: string): Promise<SessionTypeInfo[]> {
    throw new AppError(
      `External scheduling via ${this.platform} is not yet configured`,
      501,
    );
  }
}

// ---------------------------------------------------------------------------
// Internal row types used only by the adapter
// ---------------------------------------------------------------------------

interface BookingRow {
  scheduled_at: string;
  duration_minutes: number;
}

interface SessionTypeRow {
  id: string;
  name: string;
  duration_minutes: number;
  price_cents: number;
  is_virtual: boolean;
  capacity: number;
}
