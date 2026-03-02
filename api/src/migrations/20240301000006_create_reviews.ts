import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('reviews', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('booking_id')
      .unique()
      .notNullable()
      .references('id')
      .inTable('bookings');
    table
      .uuid('reviewer_user_id')
      .notNullable()
      .references('id')
      .inTable('users');
    table
      .uuid('coach_profile_id')
      .notNullable()
      .references('id')
      .inTable('coach_profiles');
    table.decimal('overall_rating', 2, 1).notNullable();
    table.jsonb('sub_ratings').defaultTo('{}');
    table.text('text').nullable();
    table.text('coach_response').nullable();
    table.boolean('is_moderated').defaultTo(false);
    table.timestamps(true, true);
  });

  await knex.raw(`
    ALTER TABLE reviews
    ADD CONSTRAINT chk_reviews_rating
    CHECK (overall_rating >= 1 AND overall_rating <= 5)
  `);

  await knex.raw('CREATE INDEX idx_reviews_coach ON reviews(coach_profile_id)');
  await knex.raw('CREATE INDEX idx_reviews_reviewer ON reviews(reviewer_user_id)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('reviews');
}
