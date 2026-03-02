import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('coach_profiles', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('user_id')
      .unique()
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.string('display_name', 150).notNullable();
    table.text('bio').nullable();
    table.text('video_url').nullable();
    table.integer('years_experience').defaultTo(0);
    table.integer('service_radius_miles').defaultTo(25);
    table.string('scheduling_mode', 20).notNullable().defaultTo('native');
    table.string('scheduling_platform', 50).nullable();
    table.text('scheduling_api_credentials_encrypted').nullable();
    table.text('external_booking_url').nullable();
    table.string('stripe_account_id', 255).nullable();
    table.boolean('stripe_onboarding_complete').defaultTo(false);
    table.string('background_check_status', 20).defaultTo('none');
    table.string('background_check_id', 255).nullable();
    table.boolean('is_active').defaultTo(false);
    table.boolean('is_verified').defaultTo(false);
    table.integer('response_time_avg').nullable();
    table.decimal('completion_rate', 5, 2).defaultTo(100.0);
    table.integer('total_sessions').defaultTo(0);
    table.text('location_address').nullable();
    table.string('location_city', 100).nullable();
    table.string('location_state', 50).nullable();
    table.string('location_zip', 20).nullable();
    table.timestamps(true, true);
  });

  // Geography column and CHECK constraints require raw SQL
  await knex.raw(`
    ALTER TABLE coach_profiles
    ADD COLUMN location geography(POINT, 4326)
  `);

  await knex.raw(`
    ALTER TABLE coach_profiles
    ADD CONSTRAINT chk_coach_scheduling_mode
    CHECK (scheduling_mode IN ('api', 'linkout', 'native'))
  `);

  await knex.raw(`
    ALTER TABLE coach_profiles
    ADD CONSTRAINT chk_coach_bg_check_status
    CHECK (background_check_status IN ('none', 'pending', 'passed', 'failed', 'expired'))
  `);

  await knex.raw('CREATE INDEX idx_coach_profiles_user ON coach_profiles(user_id)');
  await knex.raw('CREATE INDEX idx_coach_profiles_location ON coach_profiles USING GIST(location)');
  await knex.raw('CREATE INDEX idx_coach_profiles_active ON coach_profiles(is_active)');

  // Coach-sport junction table
  await knex.schema.createTable('coach_sports', (table) => {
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
      .inTable('sports')
      .onDelete('CASCADE');
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
    table.unique(['coach_profile_id', 'sport_id']);
  });

  // UUID array and text array columns via raw SQL
  await knex.raw(`
    ALTER TABLE coach_sports
    ADD COLUMN skill_ids UUID[] DEFAULT '{}',
    ADD COLUMN experience_levels TEXT[] DEFAULT '{}',
    ADD COLUMN age_groups TEXT[] DEFAULT '{}'
  `);

  await knex.raw('CREATE INDEX idx_coach_sports_coach ON coach_sports(coach_profile_id)');
  await knex.raw('CREATE INDEX idx_coach_sports_sport ON coach_sports(sport_id)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('coach_sports');
  await knex.schema.dropTableIfExists('coach_profiles');
}
