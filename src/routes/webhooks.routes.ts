import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import { getEnv } from "../config/env";
import { prisma } from "../db/prisma";
import { verifyAndDecodeTruoraJwt } from "../integrations/truora.webhook";
import { handleTruoraWebhook } from "../services/kyc.service";
import { StripePaymentsClient } from "../integrations/stripe.client";
import { handleStripeSucceeded } from "../services/checkout.service";
import { ValidationError, NotFoundError } from "../domain/errors";

const stripeClient = new StripePaymentsClient();

export async function webhooksRoutes(
  app: FastifyInstance,
  _opts: FastifyPluginOptions,
): Promise<void> {
  // Preserve raw body for Stripe signature verification (application/json)
  app.addContentTypeParser(
    "application/json",
    { parseAs: "buffer" },
    (req, body, done) => {
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body), "utf8");
      (req as unknown as { rawBody?: Buffer }).rawBody = buf;
      try {
        done(null, JSON.parse(buf.toString()));
      } catch (e) {
        done(e as Error, undefined);
      }
    },
  );

  // Truora sends body as JWT string (text/plain or application/jwt)
  app.addContentTypeParser("text/plain", { parseAs: "buffer" }, (_req, body, done) => {
    done(null, body.toString());
  });
  app.addContentTypeParser("application/jwt", { parseAs: "buffer" }, (_req, body, done) => {
    done(null, body.toString());
  });

  /**
   * POST /webhooks/truora
   * Body: JWT (raw string; Content-Type text/plain or application/jwt).
   * Verify JWT with TRUORA_WEBHOOK_SECRET, decode, resolve userId/wallet from KycReport, call kyc.service.
   */
  app.post<{ Body: string }>("/truora", async (request, reply) => {
    const rawBody = typeof request.body === "string" ? request.body : String(request.body ?? "");

    if (!rawBody) {
      return reply.status(400).send({ code: "VALIDATION_ERROR", message: "Empty body" });
    }

    const secret = getEnv().TRUORA_WEBHOOK_SECRET;
    let decoded;
    try {
      decoded = await verifyAndDecodeTruoraJwt(rawBody, secret);
    } catch (e) {
      if (e instanceof ValidationError) {
        return reply.status(400).send({
          code: e.code,
          message: e.message,
          details: e.details,
        });
      }
      throw e;
    }

    const kycReport = await prisma.kycReport.findUnique({
      where: { reportId: decoded.reportId },
      include: { user: true },
    });

    if (!kycReport) {
      request.log.warn({ reportId: decoded.reportId }, "Truora webhook: no KycReport for reportId");
      return reply.status(404).send({
        code: "NOT_FOUND",
        message: "Cannot associate webhook to user (reportId not found)",
      });
    }

    const userId = kycReport.userId;
    const wallet = kycReport.user.wallet;

    await handleTruoraWebhook({
      reportId: decoded.reportId,
      status: decoded.status,
      isApproved: decoded.isApproved,
      userId,
      wallet,
      raw: decoded.raw,
    });

    return reply.status(200).send({ ok: true });
  });

  /**
   * POST /webhooks/stripe
   * Raw body required for signature verification. Use request.rawBody (set by content type parser).
   */
  app.post<{
    Body: unknown;
  }>("/stripe", async (request, reply) => {
    const rawBody = (request as unknown as { rawBody?: Buffer }).rawBody;
    const signature = request.headers["stripe-signature"];

    if (!rawBody || !signature || typeof signature !== "string") {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Missing raw body or Stripe-Signature header",
      });
    }

    let parsed;
    try {
      parsed = await stripeClient.verifyAndParseWebhook({
        rawBody: new Uint8Array(rawBody),
        stripeSignature: signature,
      });
    } catch (e) {
      request.log.warn(e, "Stripe webhook verification failed");
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Invalid Stripe signature or payload",
      });
    }

    if (parsed.type !== "payment_intent.succeeded") {
      return reply.status(200).send({ received: true });
    }

    try {
      await handleStripeSucceeded(parsed);
    } catch (e) {
      if (e instanceof NotFoundError || e instanceof ValidationError) {
        request.log.warn(e, "Stripe webhook handling skipped or failed");
        return reply.status(200).send({ received: true });
      }
      throw e;
    }

    return reply.status(200).send({ received: true });
  });
}
