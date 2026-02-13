# Rebeka RWA Backend

Backend for **Rebeka** — a platform for tokenized real-world assets (RWA). It handles user registration, KYC (via Truora), fiat checkout (Stripe), and onchain operations (allowlist, mint) either **directly** (dev) or via **CRE** (Chain Runtime Engine) in production.

---

## What this project does

1. **User registration** — One wallet per user; idempotent by email/wallet.
2. **KYC** — Truora webhook updates KYC status; allowlist is done **on demand at checkout** (per token), not when KYC is approved.
3. **Checkout** — User with approved KYC reserves token supply, gets a Stripe PaymentIntent (or mock in dev), then pays. Webhook marks payment and triggers mint.
4. **Onchain** — Allowlist and mint (checkpoint → mint → checkpoint) run either:
   - **Direct**: backend signs transactions (viem) — dev only.
   - **CRE**: backend triggers CRE workflows; CRE calls back our internal endpoints to verify KYC/payment/reservation, then executes chain writes.
5. **Dashboard** — User profile, portfolio (balances/pending from chain), and checkout history.

---

## Tech stack

- **Runtime:** Node.js
- **Framework:** Fastify
- **Language:** TypeScript
- **Database:** PostgreSQL (Prisma + Neon serverless driver)
- **Auth:** GetPara JWT (JWKS) for protected routes; optional **mock auth** in dev via `X-Mock-User-Id`
- **Integrations:** Truora (KYC webhook), Stripe (PaymentIntents + webhook), viem (chain), CRE (HTTP trigger)

---

## Project structure

```
src/
  app.ts                 # Fastify bootstrap, routes, error handler
  config/
    env.ts               # Zod env validation (getEnv())
  routes/
    users.routes.ts      # POST /register-user
    webhooks.routes.ts   # POST /webhooks/truora, POST /webhooks/stripe
    checkout.routes.ts   # POST /token-checkout (auth required)
    dashboard.routes.ts  # GET /user-data (auth required)
    mock.routes.ts       # POST /mock/kyc-approve, /mock/stripe-succeed (dev only)
    internal.routes.ts   # GET /internal/kyc/status, stripe/verify, reservations/verify; POST /internal/tokens
  services/             # Business logic
    users.service.ts
    kyc.service.ts
    checkout.service.ts
    dashboard.service.ts
    chainops.service.ts  # allowlist / mintWithCheckpoint (CRE or direct)
    tokens.service.ts
    chainops/            # CreChainOperator, DirectChainOperator
  auth/
    require-auth.ts      # JWT or X-Mock-User-Id (dev)
    require-internal.ts  # X-API-Key for /internal/*
    para-jwt.ts
  domain/
    types.ts             # Enums, DTOs
    dtos.ts              # Zod schemas
    errors.ts            # AppError, ValidationError, NotFoundError, etc.
  db/
    prisma.ts
    repos/               # UsersRepo, TokensRepo, CheckoutsRepo, ChainOpsRepo
  integrations/
    truora.*, stripe.*, cre.*, chain/
prisma/
  schema.prisma
docs/
  context/               # Architecture, handlers, decisions, mock setup
```

---

## Getting started

### 1. Prerequisites

- Node.js (v18+)
- PostgreSQL (or use a hosted DB; Neon is supported via `DATABASE_URL`)

### 2. Install and configure

```bash
cp .env.example .env
# Edit .env with your DATABASE_URL, and other required vars (see below)
npm install
```

### 3. Database

```bash
npm run db:migrate      # Apply migrations (dev)
# or
npm run db:migrate:deploy   # Production deploy
```

### 4. Run

```bash
npm run dev    # ts-node src/app.ts — development
# or
npm run build && npm start   # Compiled (dist/app.js)
```

Server listens on `PORT` (default 3000). Health check: `GET /health` → `{ "status": "ok" }`.

---

## Environment variables

Copy `.env.example` to `.env`. Main variables:

| Variable | Required | Description |
|----------|----------|-------------|
| `MODE` | Yes | `dev` or `prod` — affects mocks and auth behaviour |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `TRUORA_WEBHOOK_SECRET` | Yes | Verify Truora webhook JWT |
| `STRIPE_SECRET_KEY` | Yes* | Stripe API key (*not used in dev when mock Stripe is used) |
| `STRIPE_WEBHOOK_SECRET` | Yes* | Stripe webhook signature verification |
| `PARA_JWKS_URL` | Yes | GetPara JWKS URL for JWT verification |
| `CHAIN_MODE` | No | `direct` \| `cre` \| `dual` (default: `direct`) |
| `INTERNAL_API_SECRET` | No | API key for `/internal/*` (in dev, optional for easier testing) |

See `.env.example` for the full list and comments.

---

## Main endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Health check |
| POST | `/register-user` | No | Register user (email, wallet); idempotent |
| POST | `/webhooks/truora` | No | Truora KYC webhook (JWT body) |
| POST | `/webhooks/stripe` | No | Stripe webhook (raw body for signature) |
| POST | `/token-checkout` | Yes | Create checkout (body: tokenAddress, amount) |
| GET | `/user-data` | Yes | User profile, portfolio, operations |
| POST | `/mock/kyc-approve` | No | **Dev only.** Simulate KYC approved (+ optional allowlist) |
| POST | `/mock/stripe-succeed` | No | **Dev only.** Simulate payment + mint |
| GET | `/internal/kyc/status` | X-API-Key | CRE: KYC status by reportId |
| GET | `/internal/stripe/verify` | X-API-Key | CRE: payment verification by paymentIntentId |
| GET | `/internal/reservations/verify` | X-API-Key | CRE: reservation validity |
| GET | `/internal/token/info` | X-API-Key | CRE: token info by tokenAddress |
| POST | `/internal/tokens` | X-API-Key | Register new RwaToken (idempotent by tokenAddress) |

**Auth (production):** `Authorization: Bearer <GetPara JWT>`.  
**Auth (dev mock):** header `X-Mock-User-Id: <userId>` (no JWT needed when `MODE=dev`).

---

## Mock mode (frontend development)

When `MODE=dev`, the backend can run **without** real GetPara JWT, Stripe API, or Truora:

- **Auth:** Send `X-Mock-User-Id: <userId>` instead of a Bearer token on `POST /token-checkout` and `GET /user-data`.
- **Stripe:** A mock Stripe client returns fake `paymentIntentId` and `clientSecret`; no real payment. Use `POST /mock/stripe-succeed` with `operationId` to simulate payment and mint.
- **KYC:** Use `POST /mock/kyc-approve` with `userId` (and optional `tokenId`) to set the user as approved and optionally create a mock allowlist.

**Typical flow for frontend dev:**

1. `POST /register-user` → get `userId`
2. `POST /mock/kyc-approve` with `userId`
3. (Optional) `POST /internal/tokens` to register a token if needed (with any `X-API-Key` in dev if no secret is set)
4. `POST /token-checkout` with header `X-Mock-User-Id: <userId>` and body `{ tokenAddress, amount }` → get `operationId`
5. `POST /mock/stripe-succeed` with `{ operationId }` to simulate payment and mint
6. `GET /user-data` with `X-Mock-User-Id: <userId>` to see profile and operations

Detailed steps, env vars, and troubleshooting: **[docs/context/MOCK_MODE_SETUP.md](docs/context/MOCK_MODE_SETUP.md)**.

---

## How CRE fits in

In production, onchain actions (allowlist, mint) are delegated to **CRE** (Chain Runtime Engine):

1. Our backend **triggers** a CRE workflow (e.g. `kyc_allowlist` or `stripe_mint`) with a payload.
2. CRE **calls back** our **internal endpoints** to verify data before writing onchain:
   - `GET /internal/kyc/status?reportId=...` — KYC approved?
   - `GET /internal/stripe/verify?paymentIntentId=...` — Payment succeeded?
   - `GET /internal/reservations/verify?reservationId=...` — Reservation still valid?
3. CRE then runs the chain logic (allowlist, checkpoint, mint, etc.) and reports status. Our backend stores `workflowRunId` or tx hashes and can reconcile later.

Internal routes are protected with `X-API-Key` matching `INTERNAL_API_SECRET`.

---

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server (ts-node) |
| `npm run build` | Prisma generate + tsc |
| `npm start` | Run compiled app (node dist/app.js) |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run migrations (dev) |
| `npm run db:migrate:deploy` | Deploy migrations (prod) |
| `npm run db:studio` | Open Prisma Studio |

---

## Further documentation

- **[docs/context/backend_architecture.md](docs/context/backend_architecture.md)** — Architecture, modes, endpoints, schema.
- **[docs/context/HANDLERS.md](docs/context/HANDLERS.md)** — Route → service → repo flow per endpoint.
- **[docs/context/MOCK_MODE_SETUP.md](docs/context/MOCK_MODE_SETUP.md)** — Mock-only setup for frontend dev.
- **[docs/context/AUTH_GETPARA_JWT.md](docs/context/AUTH_GETPARA_JWT.md)** — GetPara JWT verification and mapping.
- **[docs/context/DECISIONES.md](docs/context/DECISIONES.md)** — Design decisions (e.g. allowlist on demand at checkout).

---

## License

ISC
