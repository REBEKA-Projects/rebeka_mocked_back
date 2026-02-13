# Mocks y experiencia de desarrollo

Endpoints mock (solo en MODE=dev) y opciones para lecturas de chain en UI/dev.

---

## 1. Endpoints mock (solo MODE=dev)

Cuando **MODE=dev**, están disponibles:

| Método | Ruta | Body | Descripción |
|--------|------|------|-------------|
| POST | /mock/kyc-approve | `{ userId, tokenId? }` | Simula KYC aprobado: pone `User.kycStatus = APPROVED`. Si se envía `tokenId`, crea una `ChainOperation` ALLOWLIST (CONFIRMED) con txHash mock para ese token. |
| POST | /mock/stripe-succeed | `{ operationId }` | Simula pago + mint: marca el checkout como PAID (con `stripePaymentIntentId` mock), crea `ChainOperation` MINT con txHash mock y pone el checkout en MINTED. |

Cuando **MODE=prod** (o NODE_ENV=production), cualquier request a **/mock/\*** responde **403 Forbidden** ("Mock endpoints are disabled in production"). No se desplegarán en producción si `MODE=prod`.

### Uso típico

1. **Registrar usuario** → POST /register-user
2. **Simular KYC aprobado** → POST /mock/kyc-approve `{ "userId": "<id>" }` (opcional: `tokenId` para allowlist mock)
3. **Crear checkout** → POST /token-checkout (con JWT) `{ "tokenAddress", "amount" }`
4. **Simular pago y mint** → POST /mock/stripe-succeed `{ "operationId": "<id del checkout>" }`

---

## 2. Chain reads (balanceOf, pending) para UI/dev

Las lecturas onchain (`balanceOf`, `pending`) están en `integrations/chain/chain.reader.ts` (**DirectChainReader**). Hoy son stubs que devuelven **0n** hasta tener ABIs y contratos.

Opciones para desarrollo de UI:

### Opción A — Valores fijos (actual)

El reader sigue devolviendo `0n`. La UI puede mostrar balances/pending en 0 o datos mock en el front para maquetar.

### Opción B — Anvil / fork local

1. Arrancar **Anvil** (o un fork): `anvil` o `anvil --fork-url <RPC>`.
2. Configurar **.env**: `RPC_URL=http://127.0.0.1:8545` (o la URL del fork).
3. Cuando los ABIs estén listos, implementar en `chain.reader.ts` las llamadas reales (p. ej. con viem `readContract`) a los contratos de token y distributor en esa red.
4. Los balances y `pending` serán los de las cuentas en Anvil/fork.

### Opción C — RPC de testnet

Mismo enfoche que B: `RPC_URL` apuntando a una testnet (Sepolia, etc.) y contratos desplegados allí. El reader, una vez implementado con ABIs, leerá de esa red.

### Resumen

| Objetivo | Acción |
|----------|--------|
| UI sin chain real | Dejar reader con 0n o mock en frontend. |
| Probar con datos reales en local | Anvil/fork + RPC_URL + implementar reader con ABIs. |
| Probar en testnet | RPC_URL testnet + contratos desplegados + reader con ABIs. |

El **chain writer** (allowlist, mint, checkpoint) en modo `direct` también depende de los ABIs en `chain.writer.ts`; cuando estén, las txs se firmarán con `WALLET_PRIVATE_KEY` contra la red configurada en `RPC_URL`.
