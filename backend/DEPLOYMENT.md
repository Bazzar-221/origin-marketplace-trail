# ORIGIN Backend — Deployment Guide

## Prerequisites

- Node.js 22+
- PostgreSQL 16+
- Redis 7+
- Docker + Docker Compose (for containerised deployment)
- An S3-compatible object storage bucket
- Chapa merchant account (sandbox available at https://dashboard.chapa.co)
- Telebirr merchant account from Ethio Telecom (requires approval)

---

## Local Development

### 1. Start infrastructure

```bash
docker compose up postgres redis -d
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your credentials
```

### 3. Install dependencies

```bash
npm install
npm install-scripts approve argon2
```

### 4. Run database migrations

```bash
npm run db:generate      # Generate Prisma client
npm run db:migrate       # Create/apply migrations
```

### 5. Start the API

```bash
npm run start:dev
```

API: http://localhost:3008/api/v1
Swagger: http://localhost:3008/api/v1/docs

### Email Sandbox

For the ORIGIN frontend at `http://localhost:8080` and backend at `http://localhost:3008`, set these values in the backend's local `.env` file:

```dotenv
EMAIL_PROVIDER=smtp
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USER=<Mailtrap sandbox username>
MAIL_PASSWORD=<Mailtrap sandbox password>
MAIL_FROM_NAME=ORIGIN Marketplace
MAIL_FROM_EMAIL=<sender address accepted by your sandbox>
FRONTEND_URL=http://localhost:8080
```

For Chapa hosted checkout, the browser must also use a publicly reachable HTTPS frontend URL. Chapa rejects localhost and HTTP return URLs. Open the frontend through your own HTTPS development tunnel and set `FRONTEND_URL` to that exact tunnel origin, or submit a return URL on that origin. Do not use the local `http://localhost:8080` value for Chapa checkout. The backend validates this before making the Chapa request.

Use the SMTP credentials and port shown by your Mailtrap Email Sandbox. Keep them in the untracked backend `.env`; do not place them in frontend variables or commit them. Restart the backend after changing this configuration. Startup verifies the SMTP connection and fails with a configuration error if the sandbox cannot be reached.

To test registration, submit a normal buyer, seller, or wholesale registration in the frontend. The API still stores a random token hash and requires the existing verification flow. Open the Mailtrap Email Sandbox inbox and click the verification link; it returns to the configured `FRONTEND_URL`. Password reset mail uses the same provider and links to `/reset-password`.

An authenticated `SUPER_ADMIN` can also call `POST /api/v1/admin/email/test` with its existing access token in development. The endpoint has no recipient input, sends only to the signed-in administrator's account email, and is unavailable outside `NODE_ENV=development`.

---

## Production Deployment

### Docker build

```bash
docker build -t origin-api:latest --target runner .
```

### Environment variables (production)

Set all variables from `.env.example`.

**Critical production settings:**
```
NODE_ENV=production
JWT_ACCESS_SECRET=<64+ char random string>
JWT_REFRESH_SECRET=<64+ char random string — different from access secret>
CHAPA_SECRET_KEY=<from Chapa dashboard>
CHAPA_WEBHOOK_SECRET=<from Chapa dashboard>
CHAPA_ENABLED=true           # Only after merchant approval
REAL_PAYMENTS_ENABLED=true   # Only after full testing
PAYOUTS_ENABLED=false        # Keep false until regulatory clearance
EMAIL_PROVIDER=resend        # Use live provider in production; SMTP remains available if selected explicitly
MAIL_FROM_NAME=<verified sender name>
MAIL_FROM_EMAIL=<verified sender address>
RESEND_API_KEY=<live provider API key when EMAIL_PROVIDER=resend>
```

### Database migrations in production

```bash
# NEVER use migrate dev or migrate reset in production
npx prisma migrate deploy
```

### Health checks

- Liveness: `GET /api/v1/health/live`
- Readiness: `GET /api/v1/health/ready` (checks DB connection)

---

## Payment Integration Checklist

### Chapa
- [ ] Register at https://dashboard.chapa.co
- [ ] Complete KYC and business verification
- [ ] Confirm supported currencies (ETB, USD)
- [ ] Configure webhook URL in Chapa dashboard: `https://api.yourdomain.com/api/v1/webhooks/chapa`
- [ ] Set webhook authentication mode (hmac recommended)
- [ ] Copy webhook secret → `CHAPA_WEBHOOK_SECRET`
- [ ] Test all flows in sandbox before enabling `CHAPA_ENABLED=true`

### Telebirr
- [ ] Register at https://developer.ethiotelecom.et
- [ ] Obtain merchant approval from Ethio Telecom
- [ ] Receive App ID, App Secret, RSA key pair
- [ ] Configure `TELEBIRR_*` environment variables
- [ ] Test in Ethio Telecom sandbox
- [ ] Enable `TELEBIRR_ENABLED=true` only after full sandbox validation

### Multi-supplier payouts
- [ ] Confirm Chapa supports marketplace/split payments for Ethiopian entities
- [ ] Confirm regulatory and banking requirements for supplier payouts
- [ ] Get legal approval for holding and disbursing supplier funds
- [ ] Only then set `PAYOUTS_ENABLED=true`

---

## Security Checklist (before production)

- [ ] All `.env` values set — no defaults from `.env.example`
- [ ] JWT secrets are 64+ character random strings
- [ ] CORS_ORIGINS matches exact frontend domain(s)
- [ ] Database user has minimal required permissions
- [ ] Redis has password configured
- [ ] HTTPS enforced at load balancer/proxy level
- [ ] Swagger docs disabled in production (`NODE_ENV=production`)
- [ ] Rate limiting configured appropriately
- [ ] Log aggregation configured — confirm no secrets logged
- [ ] Prisma migrations reviewed before `deploy`

---

## Frontend Integration

### Administrator workspace

The administrator workspace is served at `/admin` and uses `/api/v1/admin` endpoints. Before deploying it:

- Configure a random `ADMIN_MFA_ENCRYPTION_KEY` of at least 32 characters. If omitted, the MFA secret key is derived from `JWT_REFRESH_SECRET`; changing that fallback secret requires MFA re-enrollment.
- For an existing `SUPER_ADMIN` account only, set a random `ADMIN_MFA_BOOTSTRAP_TOKEN` (at least 32 characters) and enroll once at `/admin/bootstrap`. Remove the token from the deployment environment after enrollment.
- Create staff accounts through the Platform Owner invitation endpoint. Invitations expire after 48 hours and staff must enroll an authenticator app before signing in.
- Apply the additive `20261218180108_admin_security` migration with the normal reviewed `prisma migrate deploy` release step. It adds staff MFA columns and the invitation table; it does not reset or rewrite existing marketplace rows.
- Deliver invitation links through an approved private channel. The API returns the one-time token to the Platform Owner and does not send email itself.

The existing TanStack Start frontend communicates through TanStack server functions today.
To integrate the backend API:

### 1. Add an API client

Install `@tanstack/react-query` (already installed) and create:

```ts
// src/lib/api-client.ts
const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/v1';

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const token = sessionStorage.getItem('access_token');
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) throw new Error((await res.json()).message);
  return res.json();
}
```

### 2. Replace account-context.tsx localStorage auth

Replace the browser-only auth in `src/lib/account-context.tsx` with API calls:

```ts
// Registration
await apiRequest('/auth/register/buyer', { method: 'POST', body: JSON.stringify(dto) });

// Login — store tokens in memory/sessionStorage, not localStorage
const { accessToken, refreshToken } = await apiRequest('/auth/login', { method: 'POST', ... });
sessionStorage.setItem('access_token', accessToken);

// Products — replace static catalog.ts
const products = await apiRequest('/products?limit=20&page=1');
```

### 3. Environment variable

```
VITE_API_URL=https://api.yourdomain.com/api/v1
```

**Never put `CHAPA_SECRET_KEY`, `JWT_ACCESS_SECRET`, or any server secret in a `VITE_` variable.**
