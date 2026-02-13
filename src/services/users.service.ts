import type { User } from "@prisma/client";
import { UsersRepo } from "../db/repos/users.repo";
import { NotFoundError } from "../domain/errors";

/**
 * User registration (idempotent by email/wallet) and get by id.
 */
export const usersService = {
  /**
   * Register user. Returns existing user if email or wallet already exists (idempotent).
   * Throws ConflictError if email and wallet belong to different users.
   */
  async registerUser(params: { email: string; wallet: string }): Promise<User> {
    return UsersRepo.createIdempotent(params);
  },

  /**
   * Get user by id. Throws NotFoundError if not found.
   */
  async getUser(userId: string): Promise<User> {
    const user = await UsersRepo.findById(userId);
    if (!user) {
      throw new NotFoundError("User not found", { userId });
    }
    return user;
  },
};
