import { Worker, type Job } from "bullmq";
import { createRedisConnection } from "../lib/redis.js";
import { logger } from "../utils/logger.js";
import {
  AI_ANALYSIS_QUEUE_NAME,
  type AiAnalysisJobData,
} from "../queues/aiAnalysisQueue.js";
import { runCaseAnalysis } from "../services/ai/caseAnalysisService.js";
import { caseEvents } from "../services/events/caseEvents.js";

export function createAiAnalysisWorker(): Worker<AiAnalysisJobData> {
  const aiRedis = createRedisConnection();
  const worker = new Worker<AiAnalysisJobData>(
    AI_ANALYSIS_QUEUE_NAME,
    async (job: Job<AiAnalysisJobData>) => {
      const { caseId, userId } = job.data;
      logger.info({ jobId: job.id, caseId, userId }, "Processing AI analysis job");

      try {
        const result = await runCaseAnalysis(caseId, userId);
        return result;
      } catch (err: any) {
        logger.error({ jobId: job.id, caseId, err: err.message }, "AI analysis job failed");
        throw err;
      }
    },
    {
      connection: aiRedis as any,
      concurrency: 2,
    }
  );

  worker.on("completed", (job) => {
    logger.info({ jobId: job.id, caseId: job.data.caseId }, "AI analysis job completed");
    if (job.data.caseId) {
      caseEvents.notifyCaseUpdate(job.data.caseId, "TIMELINE_UPDATED", {
        jobId: job.id,
      });
    }
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, caseId: job?.data.caseId, err: err.message }, "AI analysis job failed in worker");
  });

  return worker;
}
