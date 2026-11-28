import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/authenticate.js";
import { sendError, sendSuccess } from "../utils/response.js";
import { prisma } from "../lib/prisma.js";
import {
  createCaseAccessGrant,
  revokeCaseAccessGrant,
} from "../services/consultation/consultationService.js";

export const grantsRouter = Router({ mergeParams: true });

grantsRouter.use(authenticate);

const createGrantSchema = z.object({
  lawyerProfileId: z.string().min(1, "Lawyer Profile ID is required"),
  canViewSummary: z.boolean().default(true),
  canViewEvidence: z.boolean().default(true),
  canDownload: z.boolean().default(false),
  expiresInDays: z.number().int().min(1).max(365).default(30),
});

/**
 * POST /api/v1/cases/:caseId/grants
 * Citizen issues a scoped access grant to a verified lawyer
 */
grantsRouter.post("/", async (req, res) => {
  const params = req.params as Record<string, string>;
  const caseId = (params["caseId"] || params["id"]) as string;
  const user = req.user!;

  const parse = createGrantSchema.safeParse(req.body);
  if (!parse.success) {
    return sendError(res, "VALIDATION_ERROR", "Invalid grant parameters", 400, parse.error.format());
  }

  try {
    const grant = await createCaseAccessGrant({
      citizenId: user.id,
      caseId,
      lawyerProfileId: parse.data.lawyerProfileId,
      canViewSummary: parse.data.canViewSummary,
      canViewEvidence: parse.data.canViewEvidence,
      canDownload: parse.data.canDownload,
      expiresInDays: parse.data.expiresInDays,
    });

    return sendSuccess(res, grant, "Access grant created successfully", 201);
  } catch (err: any) {
    return sendError(res, "GRANT_CREATION_FAILED", err.message, 403);
  }
});

/**
 * GET /api/v1/cases/:caseId/grants
 * Citizen lists all grants issued for their case
 */
grantsRouter.get("/", async (req, res) => {
  const params = req.params as Record<string, string>;
  const caseId = (params["caseId"] || params["id"]) as string;
  const user = req.user!;

  try {
    const caseRecord = await prisma.case.findUnique({
      where: { id: caseId },
      select: { ownerId: true },
    });

    if (!caseRecord || caseRecord.ownerId !== user.id) {
      return sendError(res, "FORBIDDEN", "Only the case owner may view access grants", 403);
    }

    const grants = await prisma.accessGrant.findMany({
      where: { caseId },
      include: {
        lawyer: {
          include: {
            user: {
              select: { id: true, fullName: true, email: true },
            },
          },
        },
      },
      orderBy: { grantedAt: "desc" },
    });

    return sendSuccess(res, grants);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * PATCH /api/v1/cases/:caseId/grants/:grantId
 * Citizen updates granular permissions or validity on an active access grant
 */
const updateGrantSchema = z.object({
  canViewSummary: z.boolean().optional(),
  canViewEvidence: z.boolean().optional(),
  canDownload: z.boolean().optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

grantsRouter.patch("/:grantId", async (req, res) => {
  const params = req.params as Record<string, string>;
  const caseId = (params["caseId"] || params["id"]) as string;
  const grantId = params["grantId"] as string;
  const user = req.user!;

  const parse = updateGrantSchema.safeParse(req.body);
  if (!parse.success) {
    return sendError(res, "VALIDATION_ERROR", "Invalid grant update parameters", 400, parse.error.format());
  }

  try {
    const existing = await prisma.accessGrant.findUnique({
      where: { id: grantId },
      include: {
        case: { select: { ownerId: true, caseNumber: true } },
        lawyer: { select: { userId: true } },
      },
    });

    if (!existing || existing.caseId !== caseId || existing.case.ownerId !== user.id) {
      return sendError(res, "FORBIDDEN", "Only the case owner may modify this access grant", 403);
    }

    if (existing.revokedAt) {
      return sendError(res, "GRANT_REVOKED", "Cannot modify a revoked access grant. Issue a new grant instead.", 400);
    }

    const updateData: Record<string, any> = {};
    if (parse.data.canViewSummary !== undefined) updateData.canViewSummary = parse.data.canViewSummary;
    if (parse.data.canViewEvidence !== undefined) updateData.canViewEvidence = parse.data.canViewEvidence;
    if (parse.data.canDownload !== undefined) updateData.canDownload = parse.data.canDownload;
    if (parse.data.expiresInDays !== undefined) {
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + parse.data.expiresInDays);
      updateData.expiresAt = expiresAt;
    }

    const updated = await prisma.accessGrant.update({
      where: { id: grantId },
      data: updateData,
      include: {
        lawyer: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "GRANT_UPDATED",
        resourceType: "ACCESS_GRANT",
        resourceId: grantId,
        metadata: updateData,
      },
    });

    if (existing.lawyer?.userId) {
      await prisma.notification.create({
        data: {
          userId: existing.lawyer.userId,
          type: "CASE_UPDATE",
          title: "Case Access Permissions Updated",
          message: `Permissions for case ${existing.case.caseNumber} were updated by the citizen.`,
          link: `/lawyer/cases/${caseId}`,
        },
      });
    }

    return sendSuccess(res, updated, "Access grant permissions updated");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * DELETE /api/v1/cases/:caseId/grants/:grantId
 * Citizen immediately revokes lawyer's access grant
 */
grantsRouter.delete("/:grantId", async (req, res) => {
  const params = req.params as Record<string, string>;
  const caseId = (params["caseId"] || params["id"]) as string;
  const grantId = params["grantId"] as string;
  const user = req.user!;

  try {
    const revoked = await revokeCaseAccessGrant(caseId, grantId, user.id);
    return sendSuccess(res, revoked, "Access grant revoked immediately");
  } catch (err: any) {
    return sendError(res, "REVOCATION_FAILED", err.message, 403);
  }
});
