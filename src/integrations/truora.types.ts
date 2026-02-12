import { z } from "zod";

// Payload decodificado del JWT de Truora (evento Check finished).
// Basado en docs oficiales, ver TRUORA_WEBHOOK.md.
export const TruoraWebhookPayloadDto = z
  .object({
    check_id: z.string().min(1).optional(),
    check_ID: z.string().min(1).optional(),
    report_id: z.string().min(1).optional(),
    check_status: z.string().optional(), // \"Completed\" | \"Error\" | \"Delayed\"
    status: z.string().optional(),
    person_result: z.string().optional(), // \"Found\" | \"Not found\"
    identity_status: z.string().optional(), // \"Found\" | \"Not found\" | \"Dead\"
    check_type: z.string().optional(),
  })
  .passthrough();

export type TruoraWebhookPayload = z.infer<typeof TruoraWebhookPayloadDto>;

export function normalizeTruoraPayload(p: TruoraWebhookPayload) {
  const reportId = p.check_id ?? p.check_ID ?? p.report_id ?? "";
  const status = (p.check_status ?? p.status ?? "").toString();
  const isApproved =
    status === "Completed" &&
    p.person_result !== "Not found" &&
    p.identity_status !== "Dead";
  return { reportId, status, isApproved, raw: p };
}

