import type { FastifyInstance, FastifyPluginOptions } from "fastify";
import { getUserData } from "../services/dashboard.service";
import { requireAuth } from "../auth/require-auth";

export async function dashboardRoutes(
  app: FastifyInstance,
  _opts: FastifyPluginOptions,
): Promise<void> {
  /**
   * GET /user-data
   * userId from JWT only (do not accept userId in query). Auth required.
   */
  app.get("/user-data", {
    preHandler: [requireAuth],
  }, async (request, reply) => {
    if (!request.user) {
      return reply.status(401).send({ code: "UNAUTHORIZED", message: "Auth required" });
    }

    const userId = request.user.userId;
    const payload = await getUserData(userId);

    return reply.status(200).send(payload);
  });
}
