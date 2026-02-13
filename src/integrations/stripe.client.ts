import Stripe from "stripe";
import type { IPaymentsClient, CheckoutInit } from "./interfaces";
import type { StripeCheckoutMetadata, StripeWebhookParsed } from "./stripe.types";

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set");
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: "2024-06-20",
});

export class StripePaymentsClient implements IPaymentsClient {
  async createCheckout(params: {
    userId: string;
    wallet: string;
    tokenAddress: string;
    distributorAddress?: string;
    reservationId: string;
    amount: string;
    fiatAmountCents: number;
    currency: string;
  }): Promise<CheckoutInit> {
    const metadata: StripeCheckoutMetadata = {
      userId: params.userId,
      wallet: params.wallet,
      tokenAddress: params.tokenAddress,
      distributorAddress: params.distributorAddress,
      reservationId: params.reservationId,
      amount: params.amount,
    };

    const paymentIntent = await stripe.paymentIntents.create({
      amount: params.fiatAmountCents,
      currency: params.currency,
      metadata: metadata as unknown as Record<string, string>,
    });

    return {
      clientSecret: paymentIntent.client_secret ?? undefined,
      paymentIntentId: paymentIntent.id,
      raw: paymentIntent,
    };
  }

  async verifyAndParseWebhook(params: {
    rawBody: Uint8Array;
    stripeSignature: string;
  }): Promise<StripeWebhookParsed> {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error("STRIPE_WEBHOOK_SECRET is not set");
    }

    const buf = Buffer.from(params.rawBody);

    const event = stripe.webhooks.constructEvent(
      buf,
      params.stripeSignature,
      webhookSecret,
    );

    const paymentIntentEvent = event.data.object as Stripe.PaymentIntent;

    const result: StripeWebhookParsed = {
      eventId: event.id,
      type: event.type,
      parsed: {
        paymentIntentId: paymentIntentEvent.id,
        status: paymentIntentEvent.status,
        amountReceived: paymentIntentEvent.amount_received ?? 0,
        currency: paymentIntentEvent.currency,
        metadata: (paymentIntentEvent.metadata ??
          {}) as Record<string, string>,
      },
      raw: event,
    };
    return result;
  }
}

