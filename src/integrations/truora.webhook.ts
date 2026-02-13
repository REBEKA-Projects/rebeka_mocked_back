import * as jose from "jose";
import {
  TruoraWebhookPayloadDto,
  normalizeTruoraPayload,
  type TruoraWebhookPayload,
} from "./truora.types";
import { ValidationError } from "../domain/errors";

export type TruoraDecoded = {
  reportId: string;
  status: string;
  isApproved: boolean;
  raw: TruoraWebhookPayload;
};

/**
 * Verify Truora webhook JWT (HS256 with webhook secret) and decode payload.
 * Normalizes to { reportId, status, isApproved, raw }.
 */
export async function verifyAndDecodeTruoraJwt(
  rawBody: string,
  secret: string,
): Promise<TruoraDecoded> {
  const secretKey = new TextEncoder().encode(secret);

  let payload: jose.JWTPayload & Record<string, unknown>;
  try {
    const result = await jose.jwtVerify(rawBody, secretKey, {
      algorithms: ["HS256"],
    });
    payload = result.payload as jose.JWTPayload & Record<string, unknown>;
  } catch (e) {
    throw new ValidationError("Invalid Truora webhook JWT", { cause: e });
  }

  const parsed = TruoraWebhookPayloadDto.safeParse(payload);
  if (!parsed.success) {
    throw new ValidationError("Invalid Truora webhook payload", {
      errors: parsed.error.flatten(),
    });
  }

  const normalized = normalizeTruoraPayload(parsed.data);
  if (!normalized.reportId) {
    throw new ValidationError("Truora payload missing reportId (check_id/report_id)");
  }

  return {
    reportId: normalized.reportId,
    status: normalized.status,
    isApproved: normalized.isApproved,
    raw: parsed.data,
  };
}
