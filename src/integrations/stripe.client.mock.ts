import type { IPaymentsClient, CheckoutInit } from "./interfaces";
import type { StripeWebhookParsed } from "./stripe.types";

/**
 * Mock Stripe client for dev mode (returns fake PaymentIntent IDs and client secrets).
 * Use when MODE=dev and you don't want to hit real Stripe API.
 */
export class MockStripePaymentsClient implements IPaymentsClient {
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
    const mockPaymentIntentId = `pi_mock_${params.reservationId.slice(0, 8)}_${Date.now()}`;
    const mockClientSecret = `pi_mock_${params.reservationId.slice(0, 8)}_secret_${Date.now()}`;

    return {
      clientSecret: mockClientSecret,
      paymentIntentId: mockPaymentIntentId,
      raw: {
        id: mockPaymentIntentId,
        client_secret: mockClientSecret,
        metadata: {
          userId: params.userId,
          wallet: params.wallet,
          tokenAddress: params.tokenAddress,
          reservationId: params.reservationId,
          amount: params.amount,
        },
      },
    };
  }

  async verifyAndParseWebhook(_params: {
    rawBody: Uint8Array;
    stripeSignature: string;
  }): Promise<StripeWebhookParsed> {
    throw new Error("Mock Stripe client: verifyAndParseWebhook not implemented. Use /mock/stripe-succeed instead.");
  }
}
