import {
  SchedulingAdapter,
  NativeSchedulingAdapter,
  ExternalSchedulingAdapter,
} from './adapter';

/**
 * Factory that returns the appropriate scheduling adapter based on the
 * coach's chosen scheduling mode.
 *
 * - `native`  -- bookings and availability are managed directly in Postgres
 * - `api`     -- bookings are proxied to an external scheduling platform
 * - `linkout` -- coach manages their own scheduling externally (link only)
 */
export function getSchedulingAdapter(
  mode: 'native' | 'api' | 'linkout',
  platform?: string,
): SchedulingAdapter {
  switch (mode) {
    case 'native':
      return new NativeSchedulingAdapter();

    case 'api':
      return new ExternalSchedulingAdapter(platform ?? 'unknown');

    case 'linkout':
      // Linkout mode uses the same stub as api; the front end will
      // redirect users to the coach's external URL instead.
      return new ExternalSchedulingAdapter(platform ?? 'linkout');

    default:
      return new NativeSchedulingAdapter();
  }
}

export type { SchedulingAdapter } from './adapter';
export {
  NativeSchedulingAdapter,
  ExternalSchedulingAdapter,
} from './adapter';
export type {
  TimeSlot,
  AvailabilitySlot,
  ClientInfo,
  BookingResult,
  SessionTypeInfo,
} from './adapter';
