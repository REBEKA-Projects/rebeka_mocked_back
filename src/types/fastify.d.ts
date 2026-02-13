import type { AuthUser } from "../auth/types";

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthUser;
  }
}
