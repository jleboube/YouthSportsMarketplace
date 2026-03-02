import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('availability_cache', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('coach_profile_id')
      .notNullable()
      .references('id')
      .inTable('coach_profiles')
      .onDelete('CASCADE');
    table.date('date').notNullable();
    table.jsonb('slots').notNullable().defaultTo('[]');
    table.string('source', 20).notNullable().defaultTo('native');
    table.timestamp('synced_at', { useTz: true }).defaultTo(knex.fn.now());
    table.unique(['coach_profile_id', 'date']);
  });

  await knex.raw(`
    ALTER TABLE availability_cache
    ADD CONSTRAINT chk_availability_source
    CHECK (source IN ('external', 'native'))
  `);

  await knex.raw(
    'CREATE INDEX idx_availability_coach_date ON availability_cache(coach_profile_id, date)'
  );

  await knex.schema.createTable('coach_weekly_availability', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('coach_profile_id')
      .notNullable()
      .references('id')
      .inTable('coach_profiles')
      .onDelete('CASCADE');
    table.integer('day_of_week').notNullable();
    table.time('start_time').notNullable();
    table.time('end_time').notNullable();
    table.boolean('is_active').defaultTo(true);
    table.unique(['coach_profile_id', 'day_of_week', 'start_time']);
  });

  await knex.raw(`
    ALTER TABLE coach_weekly_availability
    ADD CONSTRAINT chk_day_of_week
    CHECK (day_of_week >= 0 AND day_of_week <= 6)
  `);

  await knex.raw(
    'CREATE INDEX idx_weekly_avail_coach ON coach_weekly_availability(coach_profile_id)'
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('coach_weekly_availability');
  await knex.schema.dropTableIfExists('availability_cache');
}
