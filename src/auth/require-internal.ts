import type { FastifyRequest, FastifyReply } from "fastify";
import { getEnv } from "../config/env";
import { ForbiddenError } from "../domain/errors";

const HEADER_API_KEY = "x-api-key";

/**
 * PreHandler for /internal/* routes.
 * Requires header X-API-Key to match INTERNAL_API_SECRET (server-to-server / CRE).
 * If INTERNAL_API_SECRET is not set, returns 403.
 */
export async function requireInternal(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  const secret = getEnv().INTERNAL_API_SECRET;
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
