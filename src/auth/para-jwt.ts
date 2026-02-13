import * as jose from "jose";
import { getEnv } from "../config/env";
import { UnauthorizedError } from "../domain/errors";
import type { AuthUser } from "./types";

let cachedJwks: ReturnType<typeof jose.createRemoteJWKSet> | null = null;

function getJwks(): ReturnType<typeof jose.createRemoteJWKSet> {
  if (cachedJwks) return cachedJwks;
  const { PARA_JWKS_URL } = getEnv();
  cachedJwks = jose.createRemoteJWKSet(new URL(PARA_JWKS_URL));
  return cachedJwks;
}

/**
 * Decoded GetPara JWT payload (relevant fields).
 */
type ParaJwtPayload = {
  sub: string;
  data?: {
    userId?: string;
    wallets?: Array<{ type?: string; address?: string }>;
    connectedWallets?: Array<{ type?: string; address?: string }>;
  };
  exp?: number;
  iat?: number;
  aud?: string;
};

/**
 * Verify GetPara JWT and return AuthUser (userId from sub, wallet from first EVM).
 * Throws UnauthorizedError if missing, invalid or expired.
 */
export async function verifyParaJwt(token: string): Promise<AuthUser> {
  const env = getEnv();
  const options: jose.JWTVerifyOptions = {};
  if (env.PARA_AUDIENCE) {
    options.audience = env.PARA_AUDIENCE;
  }

  const { payload } = await jose.jwtVerify(token, getJwks(), options);
  const p = payload as unknown as ParaJwtPayload;

  const userId = p.sub ?? p.data?.userId ?? "";
  if (!userId) {
    throw new UnauthorizedError("JWT missing subject (sub)");
  }

  const wallets = p.data?.wallets ?? p.data?.connectedWallets ?? [];
  const evm = wallets.find((w) => w.type === "EVM" || !w.type)?.address;

  return {
    userId,
    wallet: evm,
  };
}
