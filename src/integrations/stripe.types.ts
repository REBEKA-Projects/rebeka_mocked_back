export type StripeCheckoutMetadata = {
  userId: string;
  wallet: string;
  tokenAddress: string;
  distributorAddress?: string;
  reservationId: string; // CheckoutOperation.id
  amount: string; // token amount as string
};

export type StripeWebhookParsed = {
  eventId: string;
  type: string;
  parsed: {
    paymentIntentId: string;
    status: string;
    amountReceived: number; // in cents
    currency: string;
    metadata: Record<string, string>;
  };
  raw: unknown;
};

