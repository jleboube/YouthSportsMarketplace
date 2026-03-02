import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // 1. Enable btree_gist extension (required for exclusion constraints with mixed types)
  await knex.raw('CREATE EXTENSION IF NOT EXISTS btree_gist');

  // 2. Add exclusion constraint to prevent overlapping bookings per coach.
  // Only active bookings (pending/confirmed) are checked — cancelled/completed don't block.
  await knex.raw(`
    ALTER TABLE bookings
    ADD CONSTRAINT excl_booking_no_overlap
    EXCLUDE USING gist (
      coach_profile_id WITH =,
      tstzrange(
        scheduled_at,
        scheduled_at + (duration_minutes || ' minutes')::interval
      ) WITH &&
    )
    WHERE (status IN ('pending', 'confirmed'))
  `);

  // 3. Add idempotency_key column for duplicate submission prevention
  await knex.raw(`
    ALTER TABLE bookings
    ADD COLUMN idempotency_key VARCHAR(255) UNIQUE
  `);

  // 4. Add composite index for faster conflict lookups
  await knex.raw(
    'CREATE INDEX idx_bookings_coach_scheduled ON bookings(coach_profile_id, scheduled_at)'
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS idx_bookings_coach_scheduled');
  await knex.raw('ALTER TABLE bookings DROP COLUMN IF EXISTS idempotency_key');
  await knex.raw('ALTER TABLE bookings DROP CONSTRAINT IF EXISTS excl_booking_no_overlap');
  await knex.raw('DROP EXTENSION IF EXISTS btree_gist');
}
