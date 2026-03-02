import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('session_types', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('coach_profile_id')
      .notNullable()
      .references('id')
      .inTable('coach_profiles')
      .onDelete('CASCADE');
    table
      .uuid('sport_id')
      .notNullable()
      .references('id')
      .inTable('sports');
    table.string('name', 200).notNullable();
    table.text('description').nullable();
    table.integer('duration_minutes').notNullable();
    table.integer('price_cents').notNullable();
    table.integer('capacity').defaultTo(1);
    table.boolean('is_virtual').defaultTo(false);
    table.boolean('is_active').defaultTo(true);
    table.string('external_session_type_id', 255).nullable();
    table.timestamps(true, true);
  });

  await knex.raw('CREATE INDEX idx_session_types_coach ON session_types(coach_profile_id)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('session_types');
}
