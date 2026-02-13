import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import { TokenCheckoutBodySchema } from "../domain/dtos";
import { createCheckout } from "../services/checkout.service";
import { requireAuth } from "../auth/require-auth";

export async function checkoutRoutes(
  app: FastifyInstance,
  _opts: FastifyPluginOptions,
): Promise<void> {
  /**
   * POST /token-checkout
   * Body: { tokenAddress, amount }. userId from JWT (auth required).
   * Optional header: Idempotency-Key (v1: not stored; document retries may create multiple reservations).
   */
  app.post<{ Body: unknown }>("/token-checkout", {
    preHandler: [requireAuth],
  }, async (request, reply) => {
    if (!request.user) {
      return reply.status(401).send({ code: "UNAUTHORIZED", message: "Auth required" });
    }

    const parsed = TokenCheckoutBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Invalid body",
        details: parsed.error.flatten(),
      });
    }

    const { tokenAddress, amount } = parsed.data;
    const userId = request.user.userId;

    const result = await createCheckout({ userId, tokenAddress, amount });

    return reply.status(200).send({
      operationId: result.operationId,
      status: result.status,
      stripe: result.stripe,
    });
  });
}
