import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('schedule_exceptions', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('coach_profile_id')
      .notNullable()
      .references('id')
      .inTable('coach_profiles')
      .onDelete('CASCADE');
    table.date('exception_date').notNullable();
    table.boolean('is_available').notNullable().defaultTo(false);
    table.time('start_time').nullable();
    table.time('end_time').nullable();
    table.string('reason', 255).nullable();
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  // Unique constraint: one exception per coach per date per start_time
  // (null start_time = full day block, so COALESCE to handle uniqueness)
  await knex.raw(`
    CREATE UNIQUE INDEX idx_schedule_exceptions_unique
    ON schedule_exceptions(coach_profile_id, exception_date, COALESCE(start_time, '00:00:00'))
  `);

  await knex.raw(
    'CREATE INDEX idx_schedule_exceptions_coach_date ON schedule_exceptions(coach_profile_id, exception_date)'
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('schedule_exceptions');
}
