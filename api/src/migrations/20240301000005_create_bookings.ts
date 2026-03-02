import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('bookings', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('session_type_id')
      .notNullable()
      .references('id')
      .inTable('session_types');
    table
      .uuid('coach_profile_id')
      .notNullable()
      .references('id')
      .inTable('coach_profiles');
    table
      .uuid('client_user_id')
      .notNullable()
      .references('id')
      .inTable('users');
    table.string('status', 20).notNullable().defaultTo('pending');
    table.timestamp('scheduled_at', { useTz: true }).notNullable();
    table.integer('duration_minutes').notNullable();
    table.integer('price_cents').notNullable();
    table.integer('platform_fee_cents').notNullable().defaultTo(0);
    table.integer('coach_payout_cents').notNullable().defaultTo(0);
    table.string('external_booking_id', 255).nullable();
    table.string('payment_intent_id', 255).nullable();
    table.text('cancellation_reason').nullable();
    table.text('notes').nullable();
    table.timestamps(true, true);
  });

  await knex.raw(`
    ALTER TABLE bookings
    ADD CONSTRAINT chk_bookings_status
    CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show'))
  `);

  await knex.raw('CREATE INDEX idx_bookings_coach ON bookings(coach_profile_id)');
  await knex.raw('CREATE INDEX idx_bookings_client ON bookings(client_user_id)');
  await knex.raw('CREATE INDEX idx_bookings_status ON bookings(status)');
  await knex.raw('CREATE INDEX idx_bookings_scheduled ON bookings(scheduled_at)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('bookings');
}
