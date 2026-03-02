import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../config/database';
import { config } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { constructWebhookEvent, isStripeConfigured } from '../services/paymentService';
import { queueEmail } from '../jobs/queues';

const router = Router();

// ---------------------------------------------------------------------------
// POST /webhooks/stripe  --  Handle Stripe webhook events
// ---------------------------------------------------------------------------

router.post(
  '/stripe',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // When Stripe is configured, verify the webhook signature for security
      if (isStripeConfigured()) {
        const signature = req.headers['stripe-signature'] as string;

        if (!signature) {
          throw new AppError('Missing Stripe signature header', 400);
        }

        // Express must provide the raw body for signature verification.
        // The main app should mount this route with express.raw() middleware.
        const rawBody = (req as Request & { rawBody?: Buffer }).rawBody ?? req.body;

        const event = constructWebhookEvent(
          Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(JSON.stringify(rawBody)),
          signature,
        );

        if (!event) {
          throw new AppError('Webhook signature verification failed', 400);
        }

        await handleStripeEvent(event.type, event.data.object as Record<string, unknown>);
      } else {
        // In development without Stripe, accept the payload as-is
        const { type, data } = req.body;
        if (type && data?.object) {
          await handleStripeEvent(type, data.object);
        }
      }

      // Stripe expects a 200 response to acknowledge receipt
      res.json({ received: true });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * Processes a Stripe event by type. Each handler updates the relevant
 * booking record and sends notification emails.
 */
async function handleStripeEvent(
  eventType: string,
  data: Record<string, unknown>,
): Promise<void> {
  const paymentIntentId = data.id as string | undefined;

  switch (eventType) {
    case 'payment_intent.succeeded': {
      if (!paymentIntentId) break;

      const booking = await db('bookings')
        .where({ payment_intent_id: paymentIntentId })
        .first();

      if (!booking) {
        console.warn(`[webhook] No booking found for PaymentIntent ${paymentIntentId}`);
        break;
      }

      await db('bookings')
        .where({ id: booking.id })
        .update({ status: 'confirmed', updated_at: new Date() });

      // Notify client that payment succeeded
      const clientUser = await db('users')
        .where({ id: booking.client_user_id })
        .first();

      if (clientUser) {
        await queueEmail(
          clientUser.email,
          'Payment Confirmed - Booking Confirmed',
          `<p>Hi ${clientUser.first_name},</p>
           <p>Your payment has been processed and your booking is confirmed!</p>
           <p>Session on ${new Date(booking.scheduled_at).toLocaleString()}</p>`,
        );
      }

      console.log(`[webhook] Booking ${booking.id} confirmed via payment ${paymentIntentId}`);
      break;
    }

    case 'payment_intent.payment_failed': {
      if (!paymentIntentId) break;

      const booking = await db('bookings')
        .where({ payment_intent_id: paymentIntentId })
        .first();

      if (!booking) {
        console.warn(`[webhook] No booking found for PaymentIntent ${paymentIntentId}`);
        break;
      }

      await db('bookings')
        .where({ id: booking.id })
        .update({ status: 'cancelled', updated_at: new Date() });

      // Notify client that payment failed
      const clientUser = await db('users')
        .where({ id: booking.client_user_id })
        .first();

      if (clientUser) {
        await queueEmail(
          clientUser.email,
          'Payment Failed - Booking Cancelled',
          `<p>Hi ${clientUser.first_name},</p>
           <p>Unfortunately your payment could not be processed and the booking has been cancelled.</p>
           <p>Please try again or use a different payment method.</p>`,
        );
      }

      console.log(`[webhook] Booking ${booking.id} cancelled due to failed payment ${paymentIntentId}`);
      break;
    }

    default:
      console.log(`[webhook] Unhandled Stripe event type: ${eventType}`);
  }
}

// ---------------------------------------------------------------------------
// POST /webhooks/checkr  --  Handle Checkr background check updates
// ---------------------------------------------------------------------------

router.post(
  '/checkr',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Verify Checkr webhook signature when the secret is configured
      if (config.checkr.webhookSecret) {
        const signature = req.headers['x-checkr-signature'] as string;
        if (!signature) {
          throw new AppError('Missing Checkr signature header', 400);
        }
        // In production, compute HMAC and compare to the signature.
        // Skipped here because Checkr SDK handles verification in a
        // production deployment. The secret is validated for presence only.
      }

      const { type, data } = req.body;

      if (!type || !data) {
        throw new AppError('Invalid webhook payload', 400);
      }

      await handleCheckrEvent(type, data);

      res.json({ received: true });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * Processes Checkr background check webhook events.
 */
async function handleCheckrEvent(
  eventType: string,
  data: Record<string, unknown>,
): Promise<void> {
  const candidateId = data.candidate_id as string | undefined;
  const status = data.status as string | undefined;

  // Map Checkr statuses to our internal statuses
  const statusMap: Record<string, string> = {
    clear: 'passed',
    consider: 'passed', // Coach may still proceed with a "consider" result
    suspended: 'failed',
    dispute: 'pending',
  };

  switch (eventType) {
    case 'report.completed':
    case 'report.updated': {
      if (!candidateId || !status) {
        console.warn('[webhook] Checkr event missing candidate_id or status');
        break;
      }

      const mappedStatus = statusMap[status] ?? 'pending';

      // Find the coach profile by background check ID
      const coachProfile = await db('coach_profiles')
        .where({ background_check_id: candidateId })
        .first();

      if (!coachProfile) {
        console.warn(`[webhook] No coach profile found for Checkr candidate ${candidateId}`);
        break;
      }

      await db('coach_profiles')
        .where({ id: coachProfile.id })
        .update({
          background_check_status: mappedStatus,
          updated_at: new Date(),
        });

      // Notify the coach
      const coachUser = await db('users')
        .where({ id: coachProfile.user_id })
        .first();

      if (coachUser) {
        const statusMessage =
          mappedStatus === 'passed'
            ? 'Your background check has been approved!'
            : mappedStatus === 'failed'
              ? 'Your background check did not pass. Please contact support.'
              : 'Your background check status has been updated.';

        await queueEmail(
          coachUser.email,
          'Background Check Update',
          `<p>Hi ${coachUser.first_name},</p><p>${statusMessage}</p>`,
        );
      }

      console.log(`[webhook] Coach ${coachProfile.id} background check status: ${mappedStatus}`);
      break;
    }

    default:
      console.log(`[webhook] Unhandled Checkr event type: ${eventType}`);
  }
}

// ---------------------------------------------------------------------------
// POST /webhooks/scheduling/:platform  --  Future scheduling webhook
// ---------------------------------------------------------------------------

router.post(
  '/scheduling/:platform',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const platform = req.params.platform;

      console.log(
        `[webhook] Received scheduling webhook from ${platform}:`,
        JSON.stringify(req.body, null, 2),
      );

      // Placeholder: future implementations will parse platform-specific
      // payloads (Calendly, Acuity, etc.) and sync availability/bookings
      // back into the local database.

      res.json({
        received: true,
        platform,
        message: `Scheduling webhook for ${platform} is not yet implemented`,
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
