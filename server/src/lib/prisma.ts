import { PrismaClient } from "@prisma/client";
import { logger } from "../utils/logger.js";
import { env } from "../config/env.js";

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

/**
 * Execute a database operation with exponential backoff retry
 * Specifically handles Neon Serverless pool connection timeouts and transient network disconnections
 */
export async function withDbRetry<T>(
  operation: (client: PrismaClient) => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 300
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await operation(prisma);
    } catch (error: any) {
      attempt++;
      const isTransient =
        error?.code === "P1001" || // Can't reach database server
        error?.code === "P1008" || // Operations timed out
        error?.code === "P1017" || // Server closed the connection
        error?.message?.includes("Can't reach database server") ||
        error?.message?.includes("pool_timeout") ||
        error?.message?.includes("Connection pool timeout") ||
        error?.message?.includes("terminating connection due to administrator command");

      if (!isTransient || attempt >= maxRetries) {
        throw error;
      }

      const delay = baseDelayMs * Math.pow(2, attempt - 1) + Math.random() * 100;
      logger.warn(
        { attempt, maxRetries, delayMs: Math.round(delay), error: error.message },
        "Transient database connection error encountered, retrying operation"
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

export const prisma: PrismaClient =
  globalThis.prismaGlobal ??
  new PrismaClient({
    log:
      env.NODE_ENV === "development"
        ? [
            { emit: "event", level: "query" },
            { emit: "stdout", level: "error" },
            { emit: "stdout", level: "warn" },
          ]
        : [{ emit: "stdout", level: "error" }],
  });

if (env.NODE_ENV !== "production") {
  globalThis.prismaGlobal = prisma;
}

export async function checkDbConnection(): Promise<{ healthy: boolean; latencyMs?: number; error?: string }> {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - start;
    return { healthy: true, latencyMs };
  } catch (error: any) {
    logger.error({ err: error.message }, "Database health check failed");
    return { healthy: false, error: error.message };
  }
}
