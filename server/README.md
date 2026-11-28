# NyayaPacket AI — Backend API & BullMQ Worker

Bun + Express + Prisma ORM + BullMQ backend powering **NyayaPacket AI**.

## Entrypoints

- `src/index.ts` — Express REST API & SSE real-time stream server (default port `5000`).
- `src/worker.ts` — BullMQ background worker processing OCR (`ocrWorker`), audio transcription (`audioWorker`), AI case synthesis (`aiAnalysisWorker`), and PDF dossier compilation (`pdfWorker`).
- `docker-entrypoint.sh` — Container startup script running `prisma migrate deploy` and idempotent 3-account demo seeding when enabled.

## Database & Migrations

```bash
bun install
bunx prisma generate
bunx prisma migrate deploy
bun run prisma/seed.ts   # Optional taxonomy seed (CaseCategory & PracticeArea)
```

## Development & Testing

```bash
bun run dev        # Start API server with watch mode
bun run worker     # Start BullMQ worker (bun run src/worker.ts)
bun run typecheck  # TypeScript check (tsc --noEmit)
bun test           # Run full Vitest/Bun backend integration & security suite
```
