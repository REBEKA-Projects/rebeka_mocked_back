import type { IKycClient, KycDecision } from "./interfaces";
import { TruoraWebhookPayloadDto, normalizeTruoraPayload } from "./truora.types";

/**
 * Truora client.
 *
 * Para v1, asumimos que el webhook + KycService son la fuente principal de verdad.
 * Este cliente puede usarse para:
 * - Normalizar payloads de webhook (ya cubierto por truora.types).
 * - (Opcional) Consultar un endpoint interno tipo /internal/kyc/status si se necesita.
 */
export class TruoraClient implements IKycClient {
  // Ejemplo de integración simple con un endpoint interno (adaptar cuando tengas el contrato final)
  constructor(private readonly baseUrl?: string, private readonly apiKey?: string) {}

  async verifyReport(reportId: string): Promise<KycDecision> {
    if (!this.baseUrl || !this.apiKey) {
      // Para v1, podemos delegar en el estado almacenado en nuestra DB,
      // así que aquí podrías lanzar o implementar un fetch a tu propio backend.
      throw new Error("TruoraClient.verifyReport not configured (baseUrl/apiKey missing)");
    }

    const url = new URL("/internal/kyc/status", this.baseUrl);
    url.searchParams.set("reportId", reportId);

    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": this.apiKey,
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to verify KYC report: ${res.status} ${res.statusText}`);
    }

    const data = await res.json();
    // Esperamos algo como { reportId, status, isApproved, raw }
    const parsed = TruoraWebhookPayloadDto.safeParse(data.raw ?? data);
    const normalized = parsed.success ? normalizeTruoraPayload(parsed.data) : {
      reportId,
      status: data.status ?? "",
      isApproved: Boolean(data.isApproved),
      raw: data,
    };

    return {
      reportId: normalized.reportId || reportId,
      status: normalized.status,
      isApproved: normalized.isApproved,
      raw: normalized.raw,
    };
  }
}

