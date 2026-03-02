import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('blog_posts', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('author_user_id')
      .notNullable()
      .references('id')
      .inTable('users');
    table.string('title', 255).notNullable();
    table.string('slug', 255).notNullable().unique();
    table.text('excerpt').nullable();
    table.text('content').notNullable();
    table.text('cover_image_url').nullable();
    table.string('status', 20).notNullable().defaultTo('draft');
    table.timestamp('published_at').nullable();
    table.timestamps(true, true);
  });

  await knex.raw(`
    ALTER TABLE blog_posts
    ADD CONSTRAINT chk_blog_posts_status
    CHECK (status IN ('draft', 'published'))
  `);

  await knex.raw('CREATE INDEX idx_blog_posts_slug ON blog_posts(slug)');
  await knex.raw('CREATE INDEX idx_blog_posts_status_published ON blog_posts(status, published_at DESC)');
  await knex.raw('CREATE INDEX idx_blog_posts_author ON blog_posts(author_user_id)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('blog_posts');
}
