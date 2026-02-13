import type { FastifyRequest, FastifyReply } from "fastify";
import { verifyParaJwt } from "./para-jwt";
import { getEnv } from "../config/env";
import { UnauthorizedError } from "../domain/errors";
import type { AuthUser } from "./types";

const HEADER_MOCK_USER_ID = "x-mock-user-id";
const HEADER_MOCK_WALLET = "x-mock-wallet";

/**
 * PreHandler that verifies Bearer JWT (GetPara), attaches request.user (AuthUser).
 * Use on routes that require auth: GET /user-data, POST /token-checkout.
 *
 * Auth method: Authorization: Bearer <JWT>. JWT is verified with GetPara JWKS (PARA_JWKS_URL).
 * See docs/context/AUTH_GETPARA_JWT.md.
 *
 * In MODE=dev: if no valid JWT, allows mock auth via headers:
 * - X-Mock-User-Id: userId (required)
 * - X-Mock-Wallet: wallet address (optional)
 * This allows frontend to work without GetPara JWT during development.
 */
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const authHeader = request.headers.authorization;
  const { MODE } = getEnv();

  // In dev mode, allow mock auth via headers if no JWT
  if (MODE === "dev" && (!authHeader || !authHeader.startsWith("Bearer "))) {
    const mockUserId = request.headers[HEADER_MOCK_USER_ID];
    const mockWallet = request.headers[HEADER_MOCK_WALLET];

    if (mockUserId && typeof mockUserId === "string" && mockUserId.trim()) {
      request.user = {
        userId: mockUserId.trim(),
        wallet: typeof mockWallet === "string" ? mockWallet.trim() : undefined,
      };
      request.log.debug({ userId: mockUserId }, "Using mock auth (dev mode)");
      return;
    }
  }

  // Normal JWT flow
  if (!authHeader?.startsWith("Bearer ")) {
    throw new UnauthorizedError(
      MODE === "dev"
        ? "Missing Authorization header. In dev mode, use X-Mock-User-Id header or Bearer <JWT>"
        : "Missing or invalid Authorization header (expected Bearer <token>)",
    );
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
