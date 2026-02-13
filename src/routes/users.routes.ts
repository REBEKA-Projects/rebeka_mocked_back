import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import { RegisterUserDtoSchema } from "../domain/dtos";
import { usersService } from "../services/users.service";
import { ConflictError } from "../domain/errors";

export async function usersRoutes(
  app: FastifyInstance,
  _opts: FastifyPluginOptions,
): Promise<void> {
  /**
   * POST /register-user
   * Body: { email, wallet }
   * Idempotent: same email or wallet returns existing user (200).
   * No auth; protect with rate limiting in production.
   */
  app.post<{
    Body: unknown;
  }>("/register-user", async (request, reply) => {
    const parsed = RegisterUserDtoSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        code: "VALIDATION_ERROR",
        message: "Invalid body",
        details: parsed.error.flatten(),
      });
    }

    const { email, wallet } = parsed.data;

    try {
      const user = await usersService.registerUser({ email, wallet });
      return reply.status(200).send({
        userId: user.id,
        email: user.email,
        wallet: user.wallet,
        kycStatus: user.kycStatus,
      });
    } catch (e) {
      if (e instanceof ConflictError) {
        return reply.status(409).send({
          code: "CONFLICT",
          message: e.message,
          details: e.details,
        });
      }
      throw e;
    }
  });
}
