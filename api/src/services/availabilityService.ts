import { db } from '../config/database';
import { AppError } from '../middleware/errorHandler';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GranularSlot {
  start: string;  // ISO 8601 datetime
  end: string;    // ISO 8601 datetime
  available: boolean;
  sessionTypeIds: string[];
}

export interface AvailabilityDay {
  date: string;  // YYYY-MM-DD
  slots: GranularSlot[];
}

interface WeeklyWindow {
  day_of_week: number;
  start_time: string;  // HH:MM:SS
  end_time: string;    // HH:MM:SS
}

interface ExceptionRow {
  id: string;
  coach_profile_id: string;
  exception_date: string;
  is_available: boolean;
  start_time: string | null;
  end_time: string | null;
  reason: string | null;
  created_at: Date;
}

interface BookingRow {
  scheduled_at: Date;
  duration_minutes: number;
  status: string;
}

// ---------------------------------------------------------------------------
// Granular slot generation
// ---------------------------------------------------------------------------

/**
 * Generates granular bookable time slots for a coach over a date range.
 * Applies weekly schedule, exception dates, and existing bookings.
 */
export async function getGranularSlots(
  coachProfileId: string,
  startDate: string,
  endDate: string,
  slotDurationMinutes?: number,
): Promise<AvailabilityDay[]> {
  // 1. Fetch weekly availability windows
  const weeklyWindows: WeeklyWindow[] = await db('coach_weekly_availability')
    .where({ coach_profile_id: coachProfileId, is_active: true })
    .select('day_of_week', 'start_time', 'end_time')
    .orderBy('day_of_week')
    .orderBy('start_time');

  // 2. Determine slot duration (use param, or shortest session type, or default 60)
  const duration: number = slotDurationMinutes || (
    await db('session_types')
      .where({ coach_profile_id: coachProfileId, is_active: true })
      .orderBy('duration_minutes', 'asc')
      .first()
  )?.duration_minutes || 60;

  // 3. Fetch active session type IDs for this coach
  const sessionTypes = await db('session_types')
    .where({ coach_profile_id: coachProfileId, is_active: true })
    .select('id', 'duration_minutes');

  // 4. Fetch exception dates in range
  const exceptions: ExceptionRow[] = await db('schedule_exceptions')
    .where({ coach_profile_id: coachProfileId })
    .andWhere('exception_date', '>=', startDate)
    .andWhere('exception_date', '<=', endDate);

  // Build a map of exception dates for fast lookup
  const exceptionMap = new Map<string, ExceptionRow[]>();
  for (const exc of exceptions) {
    const dateStr = typeof exc.exception_date === 'string'
      ? exc.exception_date.slice(0, 10)
      : new Date(exc.exception_date).toISOString().slice(0, 10);
    const existing = exceptionMap.get(dateStr) || [];
    existing.push(exc);
    exceptionMap.set(dateStr, existing);
  }

  // 5. Fetch existing bookings in range
  const bookings: BookingRow[] = await db('bookings')
    .where({ coach_profile_id: coachProfileId })
    .whereIn('status', ['pending', 'confirmed'])
    .andWhere('scheduled_at', '>=', startDate)
    .andWhere('scheduled_at', '<=', new Date(new Date(endDate).getTime() + 86400000).toISOString())
    .select('scheduled_at', 'duration_minutes', 'status');

  // 6. Group weekly windows by day of week
  const windowsByDay = new Map<number, WeeklyWindow[]>();
  for (const w of weeklyWindows) {
    const existing = windowsByDay.get(w.day_of_week) || [];
    existing.push(w);
    windowsByDay.set(w.day_of_week, existing);
  }

  // 7. Iterate through each day in range
  const result: AvailabilityDay[] = [];
  const start = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T23:59:59');

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().slice(0, 10);
    const dayOfWeek = d.getDay();

    // Check if the entire day is blocked by exception
    const dayExceptions = exceptionMap.get(dateStr) || [];
    const fullDayBlock = dayExceptions.find(
      (e) => !e.is_available && !e.start_time,
    );

    if (fullDayBlock) {
      result.push({ date: dateStr, slots: [] });
      continue;
    }

    // Get weekly windows for this day of week
    const windows = windowsByDay.get(dayOfWeek) || [];

    if (windows.length === 0) {
      result.push({ date: dateStr, slots: [] });
      continue;
    }

    const daySlots: GranularSlot[] = [];

    for (const window of windows) {
      // Check if this specific window is blocked by a time-range exception
      const windowBlocked = dayExceptions.find(
        (e) =>
          !e.is_available &&
          e.start_time &&
          e.start_time <= window.start_time &&
          e.end_time! >= window.end_time,
      );

      if (windowBlocked) continue;

      // Generate slots within this window
      const windowStart = parseTimeToDate(dateStr, window.start_time);
      const windowEnd = parseTimeToDate(dateStr, window.end_time);

      for (
        let slotStart = new Date(windowStart);
        slotStart.getTime() + duration * 60_000 <= windowEnd.getTime();
        slotStart = new Date(slotStart.getTime() + duration * 60_000)
      ) {
        const slotEnd = new Date(slotStart.getTime() + duration * 60_000);

        // Check if blocked by time-range exception
        const slotBlocked = dayExceptions.find(
          (e) =>
            !e.is_available &&
            e.start_time &&
            parseTimeToDate(dateStr, e.start_time) < slotEnd &&
            parseTimeToDate(dateStr, e.end_time!) > slotStart,
        );

        if (slotBlocked) continue;

        // Check if overlaps with an existing booking
        const isBooked = bookings.some((b) => {
          const bStart = new Date(b.scheduled_at).getTime();
          const bEnd = bStart + b.duration_minutes * 60_000;
          return bStart < slotEnd.getTime() && bEnd > slotStart.getTime();
        });

        // Find which session types fit this slot duration
        const fittingSessionTypeIds = sessionTypes
          .filter((st) => st.duration_minutes <= duration)
          .map((st) => st.id);

        daySlots.push({
          start: slotStart.toISOString(),
          end: slotEnd.toISOString(),
          available: !isBooked,
          sessionTypeIds: fittingSessionTypeIds,
        });
      }
    }

    result.push({ date: dateStr, slots: daySlots });
  }

  return result;
}

// ---------------------------------------------------------------------------
// Exception date CRUD
// ---------------------------------------------------------------------------

export async function getCoachExceptions(
  coachProfileId: string,
  startDate?: string,
  endDate?: string,
): Promise<ExceptionRow[]> {
  let query = db('schedule_exceptions')
    .where({ coach_profile_id: coachProfileId })
    .orderBy('exception_date', 'asc');

  if (startDate) {
    query = query.andWhere('exception_date', '>=', startDate);
  }
  if (endDate) {
    query = query.andWhere('exception_date', '<=', endDate);
  }

  return query;
}

export async function addException(
  coachProfileId: string,
  exceptionDate: string,
  isAvailable: boolean,
  startTime?: string,
  endTime?: string,
  reason?: string,
): Promise<ExceptionRow> {
  // Verify coach profile exists
  const profile = await db('coach_profiles').where({ id: coachProfileId }).first();
  if (!profile) {
    throw new AppError('Coach profile not found', 404);
  }

  const [exception] = await db('schedule_exceptions')
    .insert({
      coach_profile_id: coachProfileId,
      exception_date: exceptionDate,
      is_available: isAvailable,
      start_time: startTime ?? null,
      end_time: endTime ?? null,
      reason: reason ?? null,
    })
    .returning('*');

  return exception;
}

export async function removeException(
  exceptionId: string,
  coachProfileId: string,
): Promise<void> {
  const deleted = await db('schedule_exceptions')
    .where({ id: exceptionId, coach_profile_id: coachProfileId })
    .del();

  if (!deleted) {
    throw new AppError('Exception not found', 404);
  }
}

// ---------------------------------------------------------------------------
// Weekly availability management
// ---------------------------------------------------------------------------

const DAY_MAP: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export async function getWeeklyAvailability(
  coachProfileId: string,
): Promise<Record<string, Array<{ start: string; end: string }>>> {
  const rows = await db('coach_weekly_availability')
    .where({ coach_profile_id: coachProfileId, is_active: true })
    .orderBy('day_of_week')
    .orderBy('start_time');

  const result: Record<string, Array<{ start: string; end: string }>> = {
    sunday: [],
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
  };

  const dayNames = Object.keys(DAY_MAP);
  for (const row of rows) {
    const dayName = dayNames[row.day_of_week];
    if (dayName) {
      result[dayName].push({
        start: row.start_time.slice(0, 5), // HH:MM
        end: row.end_time.slice(0, 5),
      });
    }
  }

  return result;
}

export async function updateWeeklyAvailability(
  coachProfileId: string,
  schedule: Record<string, Array<{ start: string; end: string }>>,
): Promise<void> {
  await db.transaction(async (trx) => {
    // Delete all existing availability for this coach
    await trx('coach_weekly_availability')
      .where({ coach_profile_id: coachProfileId })
      .del();

    // Insert new availability
    const rows: Array<{
      coach_profile_id: string;
      day_of_week: number;
      start_time: string;
      end_time: string;
      is_active: boolean;
    }> = [];

    for (const [dayName, slots] of Object.entries(schedule)) {
      const dayNum = DAY_MAP[dayName.toLowerCase()];
      if (dayNum === undefined) continue;

      for (const slot of slots) {
        if (slot.start && slot.end) {
          rows.push({
            coach_profile_id: coachProfileId,
            day_of_week: dayNum,
            start_time: slot.start,
            end_time: slot.end,
            is_active: true,
          });
        }
      }
    }

    if (rows.length > 0) {
      await trx('coach_weekly_availability').insert(rows);
    }
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseTimeToDate(dateStr: string, timeStr: string): Date {
  // timeStr can be "HH:MM" or "HH:MM:SS"
  const normalized = timeStr.length === 5 ? `${timeStr}:00` : timeStr;
  return new Date(`${dateStr}T${normalized}`);
}
