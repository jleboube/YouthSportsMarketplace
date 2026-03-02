import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('notifications', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.string('type', 50).notNullable();
    table.string('title', 255).notNullable();
    table.text('body').nullable();
    table.jsonb('data').defaultTo('{}');
    table.string('channel', 20).notNullable();
    table.string('status', 20).notNullable().defaultTo('pending');
    table.timestamp('sent_at', { useTz: true }).nullable();
    table.timestamp('read_at', { useTz: true }).nullable();
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  await knex.raw(`
    ALTER TABLE notifications
    ADD CONSTRAINT chk_notifications_channel
    CHECK (channel IN ('email', 'sms', 'push', 'in_app'))
  `);

  await knex.raw(`
    ALTER TABLE notifications
    ADD CONSTRAINT chk_notifications_status
    CHECK (status IN ('pending', 'sent', 'failed'))
  `);

  await knex.raw('CREATE INDEX idx_notifications_user ON notifications(user_id)');
  await knex.raw('CREATE INDEX idx_notifications_status ON notifications(status)');

  // Credentials table for coach certifications and experience
  await knex.schema.createTable('credentials', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('coach_profile_id')
      .notNullable()
      .references('id')
      .inTable('coach_profiles')
      .onDelete('CASCADE');
    table.string('type', 50).notNullable();
    table.string('name', 255).notNullable();
    table.string('issuer', 255).nullable();
    table.integer('year').nullable();
    table.text('document_url').nullable();
    table.string('verification_status', 20).defaultTo('pending');
    table
      .uuid('verified_by')
      .nullable()
      .references('id')
      .inTable('users');
    table.timestamp('verified_at', { useTz: true }).nullable();
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  await knex.raw(`
    ALTER TABLE credentials
    ADD CONSTRAINT chk_credentials_type
    CHECK (type IN ('certification', 'playing_experience', 'education'))
  `);

  await knex.raw(`
    ALTER TABLE credentials
    ADD CONSTRAINT chk_credentials_verification
    CHECK (verification_status IN ('pending', 'verified', 'rejected'))
  `);

  await knex.raw('CREATE INDEX idx_credentials_coach ON credentials(coach_profile_id)');

  // Messages table for coach-parent communication
  await knex.schema.createTable('messages', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('sender_user_id')
      .notNullable()
      .references('id')
      .inTable('users');
    table
      .uuid('recipient_user_id')
      .notNullable()
      .references('id')
      .inTable('users');
    table
      .uuid('booking_id')
      .nullable()
      .references('id')
      .inTable('bookings');
    table.text('body').notNullable();
    table.boolean('is_read').defaultTo(false);
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  await knex.raw('CREATE INDEX idx_messages_sender ON messages(sender_user_id)');
  await knex.raw('CREATE INDEX idx_messages_recipient ON messages(recipient_user_id)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('messages');
  await knex.schema.dropTableIfExists('credentials');
  await knex.schema.dropTableIfExists('notifications');
}
