import { prisma } from "../db/prisma";
import type { KycStatus } from "@prisma/client";

export type HandleTruoraWebhookParams = {
  reportId: string;
  status: string;
  isApproved: boolean;
  userId: string;
  wallet: string;
  raw: unknown;
};

/**
 * Handle Truora webhook payload: upsert KycReport, update User.kycStatus.
 * No chain calls (allowlist is on demand at checkout). See DECISIONES.md.
 */
export async function handleTruoraWebhook(
  params: HandleTruoraWebhookParams,
): Promise<void> {
  const { reportId, status, isApproved, userId, wallet, raw } = params;

  const kycStatus: KycStatus = isApproved ? "APPROVED" : "REJECTED";

  await prisma.$transaction([
    prisma.kycReport.upsert({
      where: { reportId },
      create: {
        userId,
        provider: "truora",
        reportId,
        status,
        isApproved,
        payloadJson: raw as object,
      },
      update: {
        status,
        isApproved,
        payloadJson: raw as object,
      },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { kycStatus },
    }),
  ]);
}
