import type { FastifyRequest, FastifyReply } from "fastify";
import { getEnv } from "../config/env";
import { ForbiddenError } from "../domain/errors";

const HEADER_API_KEY = "x-api-key";

/**
 * PreHandler for /internal/* routes.
 * Requires header X-API-Key to match INTERNAL_API_SECRET (server-to-server / CRE).
 * In MODE=dev: if INTERNAL_API_SECRET is not set, allows any X-API-Key header (or none).
 */
export async function requireInternal(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  const { MODE, INTERNAL_API_SECRET } = getEnv();
  const secret = INTERNAL_API_SECRET;

  // In dev mode, if secret is not configured, allow any request (for easier testing)
  if (MODE === "dev" && (!secret || secret.length === 0)) {
    request.log.debug("Internal API: allowing request in dev mode (no secret configured)");
    return;
  }

  // If secret is configured (or in prod), require it
  if (!secret || secret.length === 0) {
    throw new ForbiddenError("Internal API secret not configured", {
      hint: "Set INTERNAL_API_SECRET to enable /internal/* endpoints",
    });
  }

  const key = request.headers[HEADER_API_KEY];
  const provided = typeof key === "string" ? key.trim() : Array.isArray(key) ? key[0]?.trim() : "";

  if (!provided || provided !== secret) {
    throw new ForbiddenError("Invalid or missing API key", {
      hint: "Send X-API-Key header with the internal secret",
    });
  }
}
