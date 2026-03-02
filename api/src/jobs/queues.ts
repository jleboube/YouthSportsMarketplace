import { Queue } from 'bullmq';
import { config } from '../config/env';

const connection = {
  host: config.redis.host,
  port: config.redis.port,
};

export const notificationQueue = new Queue('notifications', { connection });

/**
 * Enqueue an email to be sent by the worker.
 */
export async function queueEmail(
  to: string,
  subject: string,
  html: string,
): Promise<void> {
  await notificationQueue.add('send-email', { to, subject, html });
}

/**
 * Enqueue an SMS to be sent by the worker.
 */
export async function queueSms(to: string, message: string): Promise<void> {
  await notificationQueue.add('send-sms', { to, message });
}
