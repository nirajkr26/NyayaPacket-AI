# NyayaPacket AI — Production Deployment & Operations Guide

## 1. Executive Summary & Architecture Overview

NyayaPacket AI is architected as a secure, DPDP Act 2023 compliant LegalTech platform for India.
The system employs a decoupled, asynchronous architecture:

1. **Client Application**: React 19 Single-Page Application (SPA) built with Vite, Tailwind CSS v4, Axios, and TanStack Query, served behind Nginx (`client_max_body_size 100m`, SSE proxy buffering disabled).
2. **API Server**: Bun + Express.js REST API with strict Zod validation, JWT/JWKS token verification, and PostgreSQL row-level authorization.
3. **Background Worker Engine**: Dedicated BullMQ workers (`src/worker.ts`) orchestrating:
   - Multimodal OCR extraction via Google Gemini Vision
   - Speech-to-Text transcription via Deepgram
   - Case analysis & fact timeline synthesis via Gemini LLM
   - Headless PDF Case Packet compilation via Puppeteer Chromium (with spec-compliant `buildValidFallbackPdf` resilience) and SHA-256 tamper-evident hashing.
4. **Data Tier**:
   - **PostgreSQL (Neon or local Postgres 16)**: Single source of truth for identities, case records, claims, access grants, and audit trails.
   - **Redis (Upstash or local Redis 7)**: Message queue broker for BullMQ and rate-limiting cache.
   - **Private S3 Storage (Neon S3 or local MinIO)**: Encrypted object storage with 15-minute presigned URLs and server-relay fallback.

---

## 2. Environment Variables Specification

All sensitive production secrets must be provisioned via secret managers (e.g., AWS Secrets Manager, Doppler, or Neon Secrets).

### Server & Worker (`server/.env`)

| Variable | Description | Example / Format |
|---|---|---|
| `NODE_ENV` | Runtime environment mode | `production` |
| `PORT` | API Server listening port | `5000` |
| `DATABASE_URL` | PostgreSQL Connection String | `postgresql://user:pass@host:5432/nyayapacket?schema=public` |
| `REDIS_URL` | Redis connection URI | `rediss://default:password@xyz.upstash.io:6379` |
| `AUTH_URL` | Better Auth / Neon Auth base URL (optional in demo mode) | `https://auth.nyayapacket.in` |
| `JWKS_URL` | Identity provider cryptographic public keys | `https://auth.nyayapacket.in/.well-known/jwks.json` |
| `JWT_SECRET` | Fallback signature verification secret (min 32 chars) | `your_64_character_random_hex_string_here` |
| `AWS_ENDPOINT_URL_S3` | S3-compatible endpoint URL | `http://minio:9000` (or Neon S3 URL) |
| `AWS_REGION` | S3 Region | `ap-south-1` |
| `S3_BUCKET_NAME` | Private S3 Bucket for Evidence & Dossiers | `nyayapacket-evidence` |
| `AWS_ACCESS_KEY_ID` | S3 / MinIO access key | `minioadmin` |
| `AWS_SECRET_ACCESS_KEY` | S3 / MinIO secret key | `minioadminpassword` |
| `GEMINI_API_KEY` | Google Gemini Vision & LLM Key (single or comma-separated) | `AIzaSy...` |
| `GEMINI_API_KEYS` | Comma-separated Gemini keys for round-robin rotation & 429/403 failover | `AIzaKey1,AIzaKey2,AIzaKey3` |
| `GEMINI_MODEL` | Gemini model identifier | `gemini-3.5-flash-lite` |
| `DEEPGRAM_API_KEY` | Deepgram STT Key | `...` |
| `CORS_ORIGIN` | Allowed frontend origin(s) | `*` (or `https://app.nyayapacket.in`) |

### Client (`client/.env`, Optional)

| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Base API endpoint for client requests (defaults to `/api/v1`) | `/api/v1` |

---

## 3. One-Click Docker Compose Deployment

The repository includes a 3-service Docker Compose stack (`server`, `worker`, `client`) powered directly by `server/.env` (Neon PostgreSQL, Upstash Redis, Neon Auth, Neon S3, Gemini, and Deepgram). `./start.sh` also bootstraps `curl`, `gnupg`, `ca-certificates`, Docker Engine, and Docker Compose v2 on fresh EC2 instances:

```bash
# One-click bootstrap, build & start
./start.sh
# or directly:
docker compose up --build -d
```

On startup:
1. `server/docker-entrypoint.sh` syncs the Prisma schema (`prisma db push --skip-generate` or `prisma migrate deploy` if migrations exist), upserts the 6 case categories & practice areas (`prisma/seed.ts`), and seeds 1 Admin (`admin@nyayapacket.in`), 1 Demo Citizen (`rahul.sharma@nyayapacket.in`), and 1 Approved Demo Advocate (`vikram.sharma@nyayapacket.in`) only if the `User` table is empty.
2. `server` ensures the configured S3 bucket exists on boot.
3. `worker` and `client` wait until `server` passes `GET /health`.

### Health Verification

```bash
curl -f http://localhost:5000/health
curl -f http://localhost:5000/ready
```

---

## 4. Manual Database Schema Sync Runbook

```bash
cd server
bunx prisma db push

# Optional: Seed CaseCategory & PracticeArea taxonomy
bun run prisma/seed.ts
```

---

## 5. Security & DPDP Act 2023 Compliance Checklist

1. **PostgreSQL as Sole Authorization Authority**: Client permissions and scoped access grants (`canViewSummary`, `canViewEvidence`, `canDownload`) are strictly evaluated on every database transaction.
2. **Private Evidence Storage**: No public S3 buckets. Evidence files are only accessible via short-lived (15-min) presigned download URLs or authenticated stream endpoints after role and grant verification.
3. **Admin Privacy Safeguards**: Administrative personnel are restricted to case metadata and advocate verification documents by default; direct access to citizen evidence and statements is blocked.
4. **Immutable Security Audit Trail**: Every case creation, evidence upload, consultation booking, access grant issuance, revocation, and admin action is recorded in `AuditLog` with actor ID, timestamp, and metadata.
5. **Tamper-Evident Dossiers**: All compiled PDF packets include cover sheets with cryptographic SHA-256 digests allowing any court or advocate to independently verify file authenticity.
