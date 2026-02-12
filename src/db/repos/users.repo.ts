import { prisma } from "../prisma";
import type { User } from "@prisma/client";
import { ConflictError } from "../../domain/errors";

export class UsersRepo {
  static async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  static async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  static async findByWallet(wallet: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { wallet } });
  }

  /**
   * Create user if none exists with given email or wallet.
   * - If user already exists (by email OR wallet), returns that user (idempotent).
   * - If email pertenece a un wallet distinto, lanza ConflictError.
   */
  static async createIdempotent(params: {
    email: string;
    wallet: string;
  }): Promise<User> {
    const { email, wallet } = params;

    const byEmail = await this.findByEmail(email);
    const byWallet = await this.findByWallet(wallet);

    // Mismo usuario (mismo id) o ninguno → OK
    if (byEmail && byWallet && byEmail.id !== byWallet.id) {
      throw new ConflictError("Email and wallet belong to different users", {
        emailUserId: byEmail.id,
        walletUserId: byWallet.id,
      });
    }

    if (byEmail) return byEmail;
    if (byWallet) return byWallet;

    return prisma.user.create({
      data: {
        email,
        wallet,
      },
    });
  }
}

