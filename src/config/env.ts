import { z } from "zod";

/**
 * Zod schema for environment variables.
 * Uses process.env as source and fails fast on missing/invalid values.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  MODE: z.enum(["dev", "prod"]),

  PORT: z
    .string()
    .optional()
    .transform((val) => (val ? Number(val) : 3000))
    .pipe(z.number().int().positive()),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  CHAIN_MODE: z.enum(["direct", "cre", "dual"]).default("direct"),
  CHAIN_ID: z
    .string()
    .optional()
    .transform((val) => (val ? Number(val) : 1))
    .pipe(z.number().int().positive()),

  // Truora
  TRUORA_WEBHOOK_SECRET: z.string().min(1, "TRUORA_WEBHOOK_SECRET is required"),
  TRUORA_API_KEY: z.string().optional(),
  TRUORA_BASE_URL: z.string().optional(),

  // Stripe
  STRIPE_SECRET_KEY: z.string().min(1, "STRIPE_SECRET_KEY is required"),
  STRIPE_WEBHOOK_SECRET: z.string().min(1, "STRIPE_WEBHOOK_SECRET is required"),

  // CRE / internal
  CRE_BASE_URL: z.string().optional(),
  CRE_API_KEY: z.string().optional(),
  INTERNAL_API_SECRET: z.string().optional(),

  // GetPara auth (JWKS)
  PARA_JWKS_URL: z
    .string()
    .url("PARA_JWKS_URL must be a valid URL (Para JWKS endpoint)"),
  PARA_AUDIENCE: z.string().optional(),

  // Pricing / currency
  DEFAULT_CHECKOUT_CURRENCY: z
    .string()
    .min(3)
    .max(10)
    .default("usd"),

  // CORS: comma-separated origins for production (e.g. https://app.rebeka.com). In dev, all origins allowed if unset.
  ALLOWED_ORIGINS: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

let cachedEnv: Env | null = null;

/**
 * Read and validate environment variables once.
 * Throws on startup if something is missing/invalid.
 */
export function getEnv(): Env {
  if (cachedEnv) {
    return cachedEnv;
  }

  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // Log a readable error and crash fast
    // eslint-disable-next-line no-console
    console.error("❌ Invalid environment variables:", parsed.error.format());
    throw new Error("Invalid environment variables");
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export { EnvSchema };

