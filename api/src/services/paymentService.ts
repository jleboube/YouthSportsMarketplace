import Stripe from 'stripe';
import { config } from '../config/env';

// Lazy-initialize Stripe only when credentials are present
let stripeClient: Stripe | null = null;

function getStripe(): Stripe | null {
  if (stripeClient) return stripeClient;
  if (!config.stripe.secretKey) return null;

  stripeClient = new Stripe(config.stripe.secretKey, {
    apiVersion: '2023-10-16' as Stripe.LatestApiVersion,
  });
  return stripeClient;
}

/**
 * Whether Stripe is configured and available for payment processing.
 */
export function isStripeConfigured(): boolean {
  return Boolean(config.stripe.secretKey);
}

// ---------------------------------------------------------------------------
// Payment Intents
// ---------------------------------------------------------------------------

export interface PaymentIntentResult {
  paymentIntentId: string;
  clientSecret: string;
  status: string;
}

/**
 * Creates a Stripe PaymentIntent with an application fee for the platform.
 * When Stripe is not configured, returns null so callers can proceed
 * without payment processing (useful in development).
 */
export async function createPaymentIntent(
  amountCents: number,
  coachStripeAccountId: string | null,
  metadata: Record<string, string>,
): Promise<PaymentIntentResult | null> {
  const stripe = getStripe();
  if (!stripe) return null;

  const params: Stripe.PaymentIntentCreateParams = {
    amount: amountCents,
    currency: 'usd',
    metadata,
    automatic_payment_methods: { enabled: true },
  };

  // When the coach has a connected account, route the payment through
  // Stripe Connect and collect the platform fee as an application fee
  if (coachStripeAccountId) {
    const applicationFee = Math.round(
      amountCents * (config.stripe.platformFeePercent / 100),
    );
    params.application_fee_amount = applicationFee;
    params.transfer_data = { destination: coachStripeAccountId };
  }

  const intent = await stripe.paymentIntents.create(params);

  return {
    paymentIntentId: intent.id,
    clientSecret: intent.client_secret ?? '',
    status: intent.status,
  };
}

/**
 * Issues a full refund for a PaymentIntent.
 * Returns null when Stripe is not configured.
 */
export async function refundPayment(
  paymentIntentId: string,
): Promise<{ refundId: string; status: string } | null> {
  const stripe = getStripe();
  if (!stripe) return null;

  const refund = await stripe.refunds.create({
    payment_intent: paymentIntentId,
  });

  return {
    refundId: refund.id,
    status: refund.status ?? 'unknown',
  };
}

// ---------------------------------------------------------------------------
// Stripe Connect (coach onboarding)
// ---------------------------------------------------------------------------

/**
 * Creates a Stripe Connect Express account for a coach and returns the
 * account id. Returns null when Stripe is not configured.
 */
export async function createConnectAccount(
  coachEmail: string,
  metadata: Record<string, string> = {},
): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;

  const account = await stripe.accounts.create({
    type: 'express',
    email: coachEmail,
    metadata,
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
  });

  return account.id;
}

/**
 * Generates an onboarding link for a Stripe Connect Express account.
 * Returns null when Stripe is not configured.
 */
export async function getConnectOnboardingLink(
  stripeAccountId: string,
  returnUrl: string,
  refreshUrl?: string,
): Promise<string | null> {
  const stripe = getStripe();
  if (!stripe) return null;

  const link = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: refreshUrl ?? returnUrl,
    return_url: returnUrl,
    type: 'account_onboarding',
  });

  return link.url;
}

/**
 * Verifies a Stripe webhook signature and returns the parsed event.
 * Returns null when Stripe is not configured.
 */
export function constructWebhookEvent(
  payload: Buffer,
  signature: string,
): Stripe.Event | null {
  const stripe = getStripe();
  if (!stripe || !config.stripe.webhookSecret) return null;

  return stripe.webhooks.constructEvent(
    payload,
    signature,
    config.stripe.webhookSecret,
  );
}
