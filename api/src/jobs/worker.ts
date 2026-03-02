import { Worker, Job } from 'bullmq';
import nodemailer from 'nodemailer';
import { config } from '../config/env';
import { db } from '../config/database';

// ---------------------------------------------------------------------------
// Job data interfaces
// ---------------------------------------------------------------------------

interface EmailJobData {
  to: string;
  subject: string;
  html: string;
}

interface SmsJobData {
  to: string;
  message: string;
}

interface SyncAvailabilityJobData {
  coachProfileId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

interface BackgroundCheckJobData {
  coachProfileId: string;
  userId: string;
}

type JobData =
  | EmailJobData
  | SmsJobData
  | SyncAvailabilityJobData
  | BackgroundCheckJobData;

const connection = {
  host: config.redis.host,
  port: config.redis.port,
};

// Nodemailer transport configured from environment
const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: false, // MailDev / dev SMTP does not use TLS
});

// ---------------------------------------------------------------------------
// Job Handlers
// ---------------------------------------------------------------------------

async function handleSendEmail(data: EmailJobData): Promise<void> {
  await transporter.sendMail({
    from: config.smtp.from,
    to: data.to,
    subject: data.subject,
    html: data.html,
  });
  console.log(`[worker] Email sent to ${data.to}: "${data.subject}"`);
}

async function handleSendSms(data: SmsJobData): Promise<void> {
  // Twilio stub -- log to console until real integration is wired up
  console.log(`[worker] SMS to ${data.to}: "${data.message}"`);
}

/**
 * Syncs a coach's availability cache by expanding their weekly schedule
 * into date-specific rows in the availability_cache table for the given
 * date range. Existing bookings are subtracted from available slots.
 */
async function handleSyncAvailability(data: SyncAvailabilityJobData): Promise<void> {
  const { coachProfileId, startDate, endDate } = data;

  console.log(
    `[worker] Syncing availability for coach ${coachProfileId}: ${startDate} to ${endDate}`,
  );

  // Fetch the coach's weekly schedule
  const weeklySlots = await db('coach_weekly_availability')
    .where({ coach_profile_id: coachProfileId, is_active: true })
    .select('day_of_week', 'start_time', 'end_time');

  if (weeklySlots.length === 0) {
    console.log(`[worker] No weekly availability found for coach ${coachProfileId}`);
    return;
  }

  // Fetch existing bookings in the date range to exclude occupied slots
  const existingBookings = await db('bookings')
    .where('coach_profile_id', coachProfileId)
    .whereIn('status', ['pending', 'confirmed'])
    .andWhere('scheduled_at', '>=', startDate)
    .andWhere('scheduled_at', '<=', endDate)
    .select('scheduled_at', 'duration_minutes');

  // Build a set of occupied time ranges for quick lookup
  const occupiedRanges = existingBookings.map((b) => {
    const start = new Date(b.scheduled_at).getTime();
    const end = start + b.duration_minutes * 60_000;
    return { start, end };
  });

  // Iterate through each date in the range
  const current = new Date(startDate);
  const end = new Date(endDate);

  while (current <= end) {
    const dayOfWeek = current.getDay(); // 0=Sun ... 6=Sat
    const dateStr = current.toISOString().slice(0, 10);

    // Find weekly slots matching this day of week
    const matchingSlots = weeklySlots.filter((s) => s.day_of_week === dayOfWeek);

    if (matchingSlots.length > 0) {
      // Build available slots, filtering out times with existing bookings
      const availableSlots = matchingSlots
        .map((slot) => ({
          start_time: slot.start_time,
          end_time: slot.end_time,
          booked: false,
        }))
        .filter((slot) => {
          // Parse the slot time into a timestamp for the current date
          const [startH, startM] = slot.start_time.split(':').map(Number);
          const slotStart = new Date(current);
          slotStart.setHours(startH, startM, 0, 0);
          const slotStartMs = slotStart.getTime();

          const [endH, endM] = slot.end_time.split(':').map(Number);
          const slotEnd = new Date(current);
          slotEnd.setHours(endH, endM, 0, 0);
          const slotEndMs = slotEnd.getTime();

          // Check if any booking overlaps this slot
          const isOccupied = occupiedRanges.some(
            (range) => range.start < slotEndMs && range.end > slotStartMs,
          );

          return !isOccupied;
        });

      // Upsert into availability_cache
      await db('availability_cache')
        .insert({
          coach_profile_id: coachProfileId,
          date: dateStr,
          slots: JSON.stringify(availableSlots),
          source: 'native',
          synced_at: new Date(),
        })
        .onConflict(['coach_profile_id', 'date'])
        .merge(['slots', 'synced_at']);
    }

    current.setDate(current.getDate() + 1);
  }

  console.log(
    `[worker] Availability sync complete for coach ${coachProfileId}`,
  );
}

/**
 * Initiates a background check for a coach.
 * This is a stub that simulates the Checkr API integration.
 * In production, this would call the Checkr API with the coach's
 * details and set the status to 'pending' until the webhook fires.
 */
async function handleBackgroundCheck(data: BackgroundCheckJobData): Promise<void> {
  const { coachProfileId, userId } = data;

  console.log(
    `[worker] Initiating background check for coach ${coachProfileId} (user: ${userId})`,
  );

  // Set status to pending while the check is in progress
  await db('coach_profiles')
    .where('id', coachProfileId)
    .update({
      background_check_status: 'pending',
      updated_at: new Date(),
    });

  // Stub: In production this would call the Checkr API
  // const checkrResponse = await checkrClient.createCandidate({ ... });
  // await db('coach_profiles').where('id', coachProfileId).update({
  //   background_check_id: checkrResponse.id,
  // });

  console.log(
    `[worker] Background check initiated for coach ${coachProfileId}. ` +
    `Status set to 'pending'. Awaiting webhook callback.`,
  );
}

// ---------------------------------------------------------------------------
// Worker Setup
// ---------------------------------------------------------------------------

const worker = new Worker<JobData>(
  'notifications',
  async (job: Job<JobData>) => {
    switch (job.name) {
      case 'send-email':
        await handleSendEmail(job.data as EmailJobData);
        break;
      case 'send-sms':
        await handleSendSms(job.data as SmsJobData);
        break;
      case 'sync-availability':
        await handleSyncAvailability(job.data as SyncAvailabilityJobData);
        break;
      case 'background-check':
        await handleBackgroundCheck(job.data as BackgroundCheckJobData);
        break;
      default:
        console.warn(`[worker] Unknown job type: ${job.name}`);
    }
  },
  {
    connection,
    concurrency: 5,
  },
);

worker.on('completed', (job: Job) => {
  console.log(`[worker] Job ${job.id} (${job.name}) completed`);
});

worker.on('failed', (job: Job | undefined, err: Error) => {
  console.error(`[worker] Job ${job?.id} (${job?.name}) failed:`, err.message);
});

console.log('[worker] Notification worker started');

// Graceful shutdown
async function shutdown(): Promise<void> {
  console.log('[worker] Shutting down...');
  await worker.close();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
