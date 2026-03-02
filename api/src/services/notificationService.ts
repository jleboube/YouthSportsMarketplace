import { db } from '../config/database';
import { queueEmail } from '../jobs/queues';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface BookingWithDetails {
  id: string;
  session_type_id: string;
  coach_profile_id: string;
  client_user_id: string;
  status: string;
  scheduled_at: Date | string;
  duration_minutes: number;
  price_cents: number;
}

interface ReviewWithDetails {
  id: string;
  coach_profile_id: string;
  reviewer_user_id: string;
  overall_rating: number;
  text: string | null;
}

interface CoachProfileWithUser {
  id: string;
  user_id: string;
  display_name: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Formats a cent amount to a human-readable dollar string.
 */
function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Formats a Date or ISO string into a readable date/time string.
 */
function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

/**
 * Resolves user details by ID for email construction.
 */
async function getUserById(userId: string) {
  return db('users')
    .where('id', userId)
    .select('id', 'email', 'first_name', 'last_name')
    .first();
}

/**
 * Resolves coach profile with display name.
 */
async function getCoachProfile(coachProfileId: string) {
  return db('coach_profiles')
    .where('id', coachProfileId)
    .select('id', 'user_id', 'display_name')
    .first();
}

/**
 * Resolves session type name for a booking.
 */
async function getSessionTypeName(sessionTypeId: string): Promise<string> {
  const st = await db('session_types')
    .where('id', sessionTypeId)
    .select('name')
    .first();
  return st?.name || 'Session';
}

// ---------------------------------------------------------------------------
// Notification Methods
// ---------------------------------------------------------------------------

/**
 * Sends booking confirmation emails to both the coach and the client.
 * Includes session type, date/time, duration, and price.
 */
export async function notifyBookingConfirmed(
  booking: BookingWithDetails,
): Promise<void> {
  const [coachProfile, clientUser, sessionTypeName] = await Promise.all([
    getCoachProfile(booking.coach_profile_id),
    getUserById(booking.client_user_id),
    getSessionTypeName(booking.session_type_id),
  ]);

  if (!coachProfile || !clientUser) return;

  const coachUser = await getUserById(coachProfile.user_id);
  if (!coachUser) return;

  const scheduledDate = formatDate(booking.scheduled_at);
  const price = formatCents(booking.price_cents);

  // Email to the client
  await queueEmail(
    clientUser.email,
    'Booking Confirmed - CoachConnect',
    `<h2>Your Booking is Confirmed!</h2>
     <p>Hi ${clientUser.first_name},</p>
     <p>Your session has been confirmed. Here are the details:</p>
     <table style="border-collapse: collapse; margin: 16px 0;">
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Session:</td><td>${sessionTypeName}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Coach:</td><td>${coachProfile.display_name}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Date &amp; Time:</td><td>${scheduledDate}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Duration:</td><td>${booking.duration_minutes} minutes</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Price:</td><td>${price}</td></tr>
     </table>
     <p>If you need to reschedule or cancel, please do so at least 24 hours in advance.</p>
     <p>The CoachConnect Team</p>`,
  );

  // Email to the coach
  await queueEmail(
    coachUser.email,
    'New Booking Confirmed - CoachConnect',
    `<h2>New Booking Confirmed</h2>
     <p>Hi ${coachUser.first_name},</p>
     <p>You have a new confirmed booking:</p>
     <table style="border-collapse: collapse; margin: 16px 0;">
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Session:</td><td>${sessionTypeName}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Client:</td><td>${clientUser.first_name} ${clientUser.last_name}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Date &amp; Time:</td><td>${scheduledDate}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Duration:</td><td>${booking.duration_minutes} minutes</td></tr>
     </table>
     <p>The CoachConnect Team</p>`,
  );
}

/**
 * Sends a cancellation notification to the party who did NOT cancel.
 * The cancelling user already knows they cancelled.
 */
export async function notifyBookingCancelled(
  booking: BookingWithDetails,
  cancelledByUserId: string,
): Promise<void> {
  const [coachProfile, clientUser, sessionTypeName] = await Promise.all([
    getCoachProfile(booking.coach_profile_id),
    getUserById(booking.client_user_id),
    getSessionTypeName(booking.session_type_id),
  ]);

  if (!coachProfile || !clientUser) return;

  const coachUser = await getUserById(coachProfile.user_id);
  if (!coachUser) return;

  const scheduledDate = formatDate(booking.scheduled_at);
  const cancelledByCoach = cancelledByUserId === coachProfile.user_id;

  // Notify the other party
  const recipient = cancelledByCoach ? clientUser : coachUser;
  const cancellerName = cancelledByCoach
    ? coachProfile.display_name
    : `${clientUser.first_name} ${clientUser.last_name}`;

  await queueEmail(
    recipient.email,
    'Booking Cancelled - CoachConnect',
    `<h2>Booking Cancelled</h2>
     <p>Hi ${recipient.first_name},</p>
     <p>A booking has been cancelled by ${cancellerName}.</p>
     <table style="border-collapse: collapse; margin: 16px 0;">
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Session:</td><td>${sessionTypeName}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Original Date:</td><td>${scheduledDate}</td></tr>
     </table>
     <p>If this was unexpected, please reach out to the other party or contact support.</p>
     <p>The CoachConnect Team</p>`,
  );
}

/**
 * Sends a reminder email 24 hours before a scheduled session.
 * Notifies both the coach and the client.
 */
export async function notifyBookingReminder(
  booking: BookingWithDetails,
): Promise<void> {
  const [coachProfile, clientUser, sessionTypeName] = await Promise.all([
    getCoachProfile(booking.coach_profile_id),
    getUserById(booking.client_user_id),
    getSessionTypeName(booking.session_type_id),
  ]);

  if (!coachProfile || !clientUser) return;

  const coachUser = await getUserById(coachProfile.user_id);
  if (!coachUser) return;

  const scheduledDate = formatDate(booking.scheduled_at);

  // Reminder to the client
  await queueEmail(
    clientUser.email,
    'Reminder: Your Session is Tomorrow - CoachConnect',
    `<h2>Session Reminder</h2>
     <p>Hi ${clientUser.first_name},</p>
     <p>This is a friendly reminder that you have an upcoming session:</p>
     <table style="border-collapse: collapse; margin: 16px 0;">
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Session:</td><td>${sessionTypeName}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Coach:</td><td>${coachProfile.display_name}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Date &amp; Time:</td><td>${scheduledDate}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Duration:</td><td>${booking.duration_minutes} minutes</td></tr>
     </table>
     <p>See you there!</p>
     <p>The CoachConnect Team</p>`,
  );

  // Reminder to the coach
  await queueEmail(
    coachUser.email,
    'Reminder: Upcoming Session Tomorrow - CoachConnect',
    `<h2>Session Reminder</h2>
     <p>Hi ${coachUser.first_name},</p>
     <p>You have a session tomorrow:</p>
     <table style="border-collapse: collapse; margin: 16px 0;">
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Session:</td><td>${sessionTypeName}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Client:</td><td>${clientUser.first_name} ${clientUser.last_name}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Date &amp; Time:</td><td>${scheduledDate}</td></tr>
       <tr><td style="padding: 4px 12px 4px 0; font-weight: bold;">Duration:</td><td>${booking.duration_minutes} minutes</td></tr>
     </table>
     <p>The CoachConnect Team</p>`,
  );
}

/**
 * Notifies a coach when they receive a new review from a parent.
 */
export async function notifyNewReview(
  review: ReviewWithDetails,
): Promise<void> {
  const [coachProfile, reviewer] = await Promise.all([
    getCoachProfile(review.coach_profile_id),
    getUserById(review.reviewer_user_id),
  ]);

  if (!coachProfile || !reviewer) return;

  const coachUser = await getUserById(coachProfile.user_id);
  if (!coachUser) return;

  const stars = '★'.repeat(Math.floor(review.overall_rating)) +
    (review.overall_rating % 1 >= 0.5 ? '½' : '');

  const reviewSnippet = review.text
    ? `<blockquote style="border-left: 3px solid #ccc; padding-left: 12px; margin: 12px 0; color: #555;">"${review.text.slice(0, 300)}${review.text.length > 300 ? '...' : ''}"</blockquote>`
    : '';

  await queueEmail(
    coachUser.email,
    `New ${review.overall_rating}-Star Review - CoachConnect`,
    `<h2>You Received a New Review!</h2>
     <p>Hi ${coachUser.first_name},</p>
     <p>${reviewer.first_name} ${reviewer.last_name} left you a <strong>${stars} (${review.overall_rating}/5)</strong> review.</p>
     ${reviewSnippet}
     <p>You can respond to this review from your dashboard.</p>
     <p>The CoachConnect Team</p>`,
  );
}

/**
 * Notifies a coach that their profile has been approved by an admin.
 */
export async function notifyCoachApproved(
  coachProfile: CoachProfileWithUser,
): Promise<void> {
  const coachUser = await getUserById(coachProfile.user_id);
  if (!coachUser) return;

  await queueEmail(
    coachUser.email,
    'Your CoachConnect Profile Has Been Approved!',
    `<h2>Congratulations, ${coachUser.first_name}!</h2>
     <p>Great news -- your coaching profile "<strong>${coachProfile.display_name}</strong>" has been reviewed and approved.</p>
     <p>You are now visible to parents searching for coaches on CoachConnect.</p>
     <p>Here are some tips to attract your first clients:</p>
     <ul>
       <li>Set up your weekly availability schedule</li>
       <li>Add detailed session types with competitive pricing</li>
       <li>Upload a professional profile photo</li>
       <li>Write a compelling bio highlighting your experience</li>
     </ul>
     <p>Welcome to the CoachConnect community!</p>
     <p>The CoachConnect Team</p>`,
  );
}

/**
 * Notifies a coach about the result of their background check.
 */
export async function notifyBackgroundCheckComplete(
  coachProfile: CoachProfileWithUser,
  status: 'passed' | 'failed',
): Promise<void> {
  const coachUser = await getUserById(coachProfile.user_id);
  if (!coachUser) return;

  const isPassed = status === 'passed';

  const subject = isPassed
    ? 'Background Check Passed - CoachConnect'
    : 'Background Check Update - CoachConnect';

  const body = isPassed
    ? `<h2>Background Check Complete</h2>
       <p>Hi ${coachUser.first_name},</p>
       <p>Your background check has been completed and <strong>passed</strong>.</p>
       <p>A verified badge has been added to your profile, giving parents extra confidence when booking sessions with you.</p>
       <p>The CoachConnect Team</p>`
    : `<h2>Background Check Update</h2>
       <p>Hi ${coachUser.first_name},</p>
       <p>Your background check has been completed. Unfortunately, we were unable to verify your background at this time.</p>
       <p>This does not necessarily affect your ability to coach on the platform, but your profile will not display the verified badge.</p>
       <p>If you believe this is an error, please contact our support team for assistance.</p>
       <p>The CoachConnect Team</p>`;

  await queueEmail(coachUser.email, subject, body);
}
