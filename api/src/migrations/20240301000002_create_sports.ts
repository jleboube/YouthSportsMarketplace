import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('sports', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('name', 100).notNullable();
    table.string('slug', 100).unique().notNullable();
    table.text('icon_url').nullable();
    table.text('description').nullable();
    table.boolean('is_active').defaultTo(true);
    table.integer('display_order').defaultTo(0);
    table.jsonb('config_json').defaultTo('{}');
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('sport_skills', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('sport_id')
      .notNullable()
      .references('id')
      .inTable('sports')
      .onDelete('CASCADE');
    table.string('name', 100).notNullable();
    table.string('slug', 100).notNullable();
    table.text('description').nullable();
    table
      .uuid('parent_skill_id')
      .nullable()
      .references('id')
      .inTable('sport_skills')
      .onDelete('SET NULL');
    table.integer('display_order').defaultTo(0);
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  await knex.raw('CREATE INDEX idx_sport_skills_sport ON sport_skills(sport_id)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('sport_skills');
  await knex.schema.dropTableIfExists('sports');
}
