import { Worker, type Job } from "bullmq";
import { createRedisConnection } from "../lib/redis.js";
import { logger } from "../utils/logger.js";
import { PDF_QUEUE_NAME, type PdfGenerationJobData } from "../queues/pdfQueue.js";
import { generateCasePacket } from "../services/pdf/packetService.js";
import { caseEvents } from "../services/events/caseEvents.js";

export function createPdfWorker(): Worker<PdfGenerationJobData> {
  const pdfRedis = createRedisConnection();
  const worker = new Worker<PdfGenerationJobData>(
    PDF_QUEUE_NAME,
    async (job: Job<PdfGenerationJobData>) => {
      const { caseId, userId } = job.data;
      logger.info({ jobId: job.id, caseId, userId }, "Processing PDF packet generation job");

      try {
        const result = await generateCasePacket(caseId, userId);
        return result;
      } catch (err: any) {
        logger.error({ jobId: job.id, caseId, err: err.message }, "PDF packet generation job failed");
        throw err;
      }
    },
    {
      connection: pdfRedis as any,
      concurrency: 2,
    }
  );

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id, caseId: job.data.caseId }, "PDF generation job completed");
    if (job.data.caseId) {
      caseEvents.notifyCaseUpdate(job.data.caseId, "PACKET_UPDATED", {
        jobId: job.id,
      });
    }
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, caseId: job?.data.caseId, err: err.message }, "PDF generation job failed in worker");
  });

  return worker;
}
