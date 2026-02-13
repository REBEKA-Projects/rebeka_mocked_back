import type { FastifyRequest, FastifyReply } from "fastify";
import { verifyParaJwt } from "./para-jwt";
import { UnauthorizedError } from "../domain/errors";
import type { AuthUser } from "./types";

/**
 * PreHandler that verifies Bearer JWT (GetPara), attaches request.user (AuthUser).
 * Use on routes that require auth: GET /user-data, POST /token-checkout.
 *
 * Auth method: Authorization: Bearer <JWT>. JWT is verified with GetPara JWKS (PARA_JWKS_URL).
 * See docs/context/AUTH_GETPARA_JWT.md.
 */
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing or invalid Authorization header (expected Bearer <token>)");
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new UnauthorizedError("Missing Bearer token");
  }

  try {
    const authUser: AuthUser = await verifyParaJwt(token);
    request.user = authUser;
  } catch (e) {
    if (e instanceof UnauthorizedError) throw e;
    request.log.warn(e, "JWT verification failed");
    throw new UnauthorizedError("Invalid or expired token");
  }
}
