// Core domain enums (mirror Prisma enums for type safety in services)

export enum KycStatus {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

export enum CheckoutStatus {
  RESERVED = "RESERVED",
  EXPIRED = "EXPIRED",
  PAID = "PAID",
  MINTING = "MINTING",
  MINTED = "MINTED",
  FAILED = "FAILED",
}

export enum ChainOpType {
  ALLOWLIST = "ALLOWLIST",
  CHECKPOINT = "CHECKPOINT",
  MINT = "MINT",
  REGISTRY_UPDATE = "REGISTRY_UPDATE",
}

export enum ChainOpStatus {
  PENDING = "PENDING",
  SENT = "SENT",
  CONFIRMED = "CONFIRMED",
  FAILED = "FAILED",
}

// Re-export DTO types so consumers can import from `domain/types`
export type {
  RegisterUserDto,
  TokenCheckoutDto,
  UserDataQueryDto,
} from "./dtos";

