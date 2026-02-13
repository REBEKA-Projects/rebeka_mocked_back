# Modo Mock — Setup completo para desarrollo frontend

Guía para usar el backend en modo mock-only, sin necesidad de GetPara JWT, Stripe real, Truora, ni chain.

---

## 1. Configuración inicial

### Variables de entorno mínimas (.env)

```bash
NODE_ENV=development
MODE=dev
PORT=3000

# Database (requerido)
DATABASE_URL=postgresql://user:password@localhost:5432/rebeka

# Truora (puede ser cualquier valor en dev, no se usa)
TRUORA_WEBHOOK_SECRET=dev_secret

# Stripe (puede ser cualquier valor en dev, se usa mock)
STRIPE_SECRET_KEY=sk_test_dev
STRIPE_WEBHOOK_SECRET=whsec_dev

# GetPara (puede ser cualquier URL en dev, no se usa con mock auth)
PARA_JWKS_URL=https://api.sandbox.getpara.com/.well-known/jwks.json

# Chain (no se usa en dev con mocks)
CHAIN_MODE=direct
```

**Nota:** En `MODE=dev`, el backend usa:
- **Mock auth** (headers `X-Mock-User-Id` en lugar de JWT)
- **Mock Stripe** (no llama a la API real)
- **Mocks de KYC y pago** (`/mock/*`)

---

## 2. Flujo completo de desarrollo

### Paso 1: Registrar usuario

```bash
POST /register-user
Content-Type: application/json

{
  "email": "user@example.com",
  "wallet": "0x1234567890123456789012345678901234567890"
}
```

**Respuesta:**
```json
{
  "userId": "uuid-del-usuario",
  "email": "user@example.com",
  "wallet": "0x1234...",
  "kycStatus": "PENDING"
}
```

### Paso 2: Registrar un token (opcional, si no existe)

```bash
POST /internal/tokens
X-API-Key: <cualquier-valor-en-dev>
Content-Type: application/json

{
  "tokenAddress": "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
  "distributorAddress": "0x9876543210987654321098765432109876543210",
  "name": "Terreno Mock 1",
  "symbol": "TR1",
  "totalSupply": "1000000",
  "decimals": 0
}
```

**Nota:** En dev, `INTERNAL_API_SECRET` puede estar vacío o ser cualquier valor; el backend permite cualquier `X-API-Key` si no está configurado (o puedes setear `INTERNAL_API_SECRET=dev` y usar ese valor).

### Paso 3: Aprobar KYC (mock)

```bash
POST /mock/kyc-approve
Content-Type: application/json

{
  "userId": "uuid-del-usuario",
  "tokenId": "uuid-del-token"  // opcional: crea allowlist mock para ese token
}
```

**Respuesta:**
```json
{
  "ok": true,
  "message": "KYC approved (mock)",
  "userId": "...",
  "allowlistTxHash": "0xmock-kyc-allowlist"  // si tokenId fue enviado
}
```

### Paso 4: Crear checkout

```bash
POST /token-checkout
X-Mock-User-Id: uuid-del-usuario
X-Mock-Wallet: 0x1234567890123456789012345678901234567890  # opcional
Content-Type: application/json

{
  "tokenAddress": "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
  "amount": "100"
}
```

**Respuesta:**
```json
{
  "operationId": "uuid-del-checkout",
  "status": "RESERVED",
  "stripe": {
    "clientSecret": "pi_mock_..._secret_...",
    "paymentIntentId": "pi_mock_..."
  }
}
```

**Nota:** En `MODE=dev`, no necesitas `Authorization: Bearer <JWT>`. Usa el header `X-Mock-User-Id` con el `userId` del usuario registrado.

### Paso 5: Simular pago y mint (mock)

```bash
POST /mock/stripe-succeed
Content-Type: application/json

{
  "operationId": "uuid-del-checkout"
}
```

**Respuesta:**
```json
{
  "ok": true,
  "message": "Payment and mint simulated (mock)",
  "operationId": "...",
  "mintTxHash": "0xmock-stripe-mint"
}
```

### Paso 6: Ver datos del usuario

```bash
GET /user-data
X-Mock-User-Id: uuid-del-usuario
```

**Respuesta:**
```json
{
  "user": {
    "id": "...",
    "email": "user@example.com",
    "wallet": "0x1234...",
    "kycStatus": "APPROVED"
  },
  "portfolio": [
    {
      "tokenAddress": "0xabcdef...",
      "symbol": "TR1",
      "balance": "0",  // stubbed hasta tener ABIs
      "pending": "0"
    }
  ],
  "operations": [
    {
      "id": "...",
      "status": "MINTED",
      "amount": "100",
      "token": { ... }
    }
  ]
}
```

---

## 3. Headers para modo mock

| Header | Uso | Ejemplo |
|--------|-----|---------|
| **X-Mock-User-Id** | Reemplaza JWT en `MODE=dev`. Usa el `userId` del usuario registrado. | `X-Mock-User-Id: 550e8400-e29b-41d4-a716-446655440000` |
| **X-Mock-Wallet** | Opcional. Wallet del usuario (si no coincide con el registrado, puede causar errores). | `X-Mock-Wallet: 0x1234...` |

**Endpoints que requieren mock auth:**
- `POST /token-checkout`
- `GET /user-data`

**Endpoints públicos (no requieren auth):**
- `POST /register-user`
- `POST /mock/*` (solo en `MODE=dev`)

---

## 4. Ejemplo completo (curl)

```bash
# 1. Registrar usuario
USER_ID=$(curl -s -X POST http://localhost:3000/register-user \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","wallet":"0x1234567890123456789012345678901234567890"}' \
  | jq -r '.userId')

# 2. Aprobar KYC
curl -X POST http://localhost:3000/mock/kyc-approve \
  -H "Content-Type: application/json" \
  -d "{\"userId\":\"$USER_ID\"}"

# 3. Crear checkout
OPERATION_ID=$(curl -s -X POST http://localhost:3000/token-checkout \
  -H "Content-Type: application/json" \
  -H "X-Mock-User-Id: $USER_ID" \
  -d '{"tokenAddress":"0xabcdefabcdefabcdefabcdefabcdefabcdefabcd","amount":"100"}' \
  | jq -r '.operationId')

# 4. Simular pago
curl -X POST http://localhost:3000/mock/stripe-succeed \
  -H "Content-Type: application/json" \
  -d "{\"operationId\":\"$OPERATION_ID\"}"

# 5. Ver datos
curl http://localhost:3000/user-data \
  -H "X-Mock-User-Id: $USER_ID"
```

---

## 5. Notas importantes

- **MODE=dev** es necesario para usar mocks y mock auth.
- Los tokens deben existir en la DB antes de hacer checkout (usar `POST /internal/tokens`).
- El usuario debe tener `kycStatus=APPROVED` antes de checkout (usar `/mock/kyc-approve`).
- Los balances y `pending` en `/user-data` devuelven `0` hasta implementar los ABIs de chain.
- En producción (`MODE=prod`), los endpoints `/mock/*` devuelven 403 y se requiere JWT real.

---

## 6. Troubleshooting

| Error | Solución |
|-------|----------|
| `KYC must be approved` | Llama a `POST /mock/kyc-approve` con el `userId`. |
| `Token not found` | Registra el token con `POST /internal/tokens` primero. |
| `User not found` | Registra el usuario con `POST /register-user` y usa el `userId` correcto en `X-Mock-User-Id`. |
| `Mock endpoints are disabled` | Asegúrate de que `MODE=dev` en `.env`. |
