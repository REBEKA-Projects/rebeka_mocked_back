import { z } from "zod";

// Basic onchain address validation (EVM)
export const AddressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid EVM address");

/**
 * POST /register-user
 */
export const RegisterUserDtoSchema = z.object({
  email: z.string().email(),
  wallet: AddressSchema,
});

export type RegisterUserDto = z.infer<typeof RegisterUserDtoSchema>;

/**
 * POST /token-checkout (protected: userId from JWT)
 * amount in smallest token unit (decimals=0 → tokens directly)
 */
export const TokenCheckoutDtoSchema = z.object({
  userId: z.string().uuid(),
  tokenAddress: AddressSchema,
  amount: z.coerce.bigint().positive(),
});

export type TokenCheckoutDto = z.infer<typeof TokenCheckoutDtoSchema>;

/** Body only for POST /token-checkout when userId comes from auth */
export const TokenCheckoutBodySchema = z.object({
  tokenAddress: AddressSchema,
  amount: z.coerce.bigint().positive(),
});

export type TokenCheckoutBody = z.infer<typeof TokenCheckoutBodySchema>;

/**
 * GET /user-data
 * In producción se recomienda derivar userId desde JWT; este DTO se puede
 * usar para rutas internas/admin o como helper de validación.
 */
export const UserDataQueryDtoSchema = z.object({
  userId: z.string().uuid(),
});

export type UserDataQueryDto = z.infer<typeof UserDataQueryDtoSchema>;

