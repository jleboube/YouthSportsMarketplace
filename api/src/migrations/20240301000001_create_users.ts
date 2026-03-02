import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // PostGIS is required for geography columns
  await knex.raw('CREATE EXTENSION IF NOT EXISTS postgis');

  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('email', 255).unique().notNullable();
    table.string('password_hash', 255).notNullable();
    table.string('role', 20).notNullable();
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100).notNullable();
    table.string('phone', 20).nullable();
    table.text('avatar_url').nullable();
    table.string('timezone', 50).defaultTo('America/New_York');
    table.boolean('email_verified').defaultTo(false);
    table.boolean('phone_verified').defaultTo(false);
    table.timestamps(true, true);
  });

  // Add geography column and CHECK constraint via raw SQL
  await knex.raw(`
    ALTER TABLE users
    ADD COLUMN location geography(POINT, 4326)
  `);

  await knex.raw(`
    ALTER TABLE users
    ADD CONSTRAINT chk_users_role CHECK (role IN ('parent', 'coach', 'admin'))
  `);

  await knex.raw('CREATE INDEX idx_users_email ON users(email)');
  await knex.raw('CREATE INDEX idx_users_role ON users(role)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('users');
}
