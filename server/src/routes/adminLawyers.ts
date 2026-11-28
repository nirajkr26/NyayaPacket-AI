import { Router } from "express";
import { z } from "zod";
import {
  LawyerVerificationStatus,
  NotificationType,
  VerificationDocumentStatus,
} from "@prisma/client";
import path from "path";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/rbac.js";
import { sendError, sendSuccess } from "../utils/response.js";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { logAuditEvent } from "../services/audit/auditLogger.js";
import { createNotification } from "../services/notification/notificationService.js";
import { generatePresignedDownloadUrl, getObjectBuffer } from "../services/storage/s3Client.js";

export const adminLawyersRouter = Router();

adminLawyersRouter.use(authenticate);
adminLawyersRouter.use(requireAdmin);

const verificationDecisionSchema = z.object({
  status: z.enum([
    LawyerVerificationStatus.APPROVED,
    LawyerVerificationStatus.REJECTED,
    LawyerVerificationStatus.SUSPENDED,
  ]),
  notes: z.string().optional(),
});

/**
 * GET /api/v1/admin/lawyers
 * Retrieve lawyers filtered by verification status (defaults to all)
 */
adminLawyersRouter.get("/", async (req, res) => {
  try {
    const statusParam = req.query["status"] as LawyerVerificationStatus | undefined;
    const where: any = {};
    if (statusParam && Object.values(LawyerVerificationStatus).includes(statusParam)) {
      where.verificationStatus = statusParam;
    }

    const lawyers = await prisma.lawyerProfile.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            createdAt: true,
          },
        },
        verificationDocuments: true,
        practiceAreas: {
          include: { practiceArea: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return sendSuccess(res, lawyers);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/lawyers/:id/documents/:docId/download
 * Generate short-lived presigned URL to inspect a lawyer's Bar verification certificate
 */
adminLawyersRouter.get("/:id/documents/:docId/download", async (req, res) => {
  try {
    const lawyerProfileId = req.params["id"] as string;
    const docId = req.params["docId"] as string;

    const doc = await prisma.lawyerVerificationDocument.findFirst({
      where: { id: docId, lawyerProfileId },
    });

    if (!doc) {
      return sendError(res, "DOCUMENT_NOT_FOUND", "Verification document not found", 404);
    }

    const downloadUrl = await generatePresignedDownloadUrl(doc.storageKey, 600);
    return sendSuccess(res, { downloadUrl, expiresInSeconds: 600 }, "Document URL generated");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/lawyers/:id/documents/:docId/file
 * Stream verification document directly for reliable in-browser modal inspection
 */
adminLawyersRouter.get("/:id/documents/:docId/file", async (req, res) => {
  try {
    const lawyerProfileId = req.params["id"] as string;
    const docId = req.params["docId"] as string;

    const doc = await prisma.lawyerVerificationDocument.findFirst({
      where: { id: docId, lawyerProfileId },
    });

    if (!doc) {
      return sendError(res, "DOCUMENT_NOT_FOUND", "Verification document not found", 404);
    }

    const fileData = await getObjectBuffer(doc.storageKey);
    if (!fileData) {
      return sendError(
        res,
        "FILE_NOT_FOUND",
        "Document binary not found in storage. The advocate may need to re-upload this certificate.",
        404
      );
    }

    const ext = path.extname(doc.originalName).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".pdf": "application/pdf",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
    };
    const contentType = mimeMap[ext] || fileData.contentType || "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `inline; filename="${doc.originalName.replace(/"/g, "")}"`);
    res.setHeader("Content-Length", fileData.buffer.length.toString());
    return res.send(fileData.buffer);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/lawyers/pending
 * Retrieve list of lawyers pending verification review
 */
adminLawyersRouter.get("/pending", async (req, res) => {
  try {
    const pendingLawyers = await prisma.lawyerProfile.findMany({
      where: {
        verificationStatus: LawyerVerificationStatus.PENDING,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            createdAt: true,
          },
        },
        verificationDocuments: true,
        practiceAreas: {
          include: { practiceArea: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return sendSuccess(res, pendingLawyers);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * PATCH /api/v1/admin/lawyers/:id/verification
 * Approve or reject lawyer Bar Council verification
 */
adminLawyersRouter.patch("/:id/verification", async (req, res) => {
  const profileId = req.params["id"] as string;
  const admin = req.user!;

  const parse = verificationDecisionSchema.safeParse(req.body);
  if (!parse.success) {
    return sendError(res, "VALIDATION_ERROR", "Invalid verification decision", 400, parse.error.format());
  }

  const { status, notes } = parse.data;

  try {
    const existing = await prisma.lawyerProfile.findUnique({
      where: { id: profileId },
      include: { user: true },
    });

    if (!existing) {
      return sendError(res, "LAWYER_NOT_FOUND", "Lawyer profile not found", 404);
    }

    const isApproved = status === LawyerVerificationStatus.APPROVED;

    const updated = await prisma.lawyerProfile.update({
      where: { id: profileId },
      data: {
        verificationStatus: status,
        isListed: isApproved,
      },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    // Update document statuses
    await prisma.lawyerVerificationDocument.updateMany({
      where: { lawyerProfileId: profileId },
      data: {
        status: isApproved
          ? VerificationDocumentStatus.APPROVED
          : VerificationDocumentStatus.REJECTED,
        reviewedById: admin.id,
        reviewedAt: new Date(),
        reviewNotes: notes,
      },
    });

    // Security Audit Log
    await logAuditEvent({
      actorId: admin.id,
      action: isApproved ? "APPROVE_LAWYER" : "REJECT_LAWYER",
      resourceType: "LawyerProfile",
      resourceId: profileId,
      metadata: {
        targetUserId: existing.userId,
        newStatus: status,
        barCouncilNumber: existing.barCouncilNumber,
        notes,
      },
    });

    // Notify Advocate of verification decision (including rejection reason if rejected)
    await createNotification({
      userId: existing.userId,
      type: NotificationType.LAWYER_VERIFICATION,
      title: isApproved
        ? "Bar Council Accreditation Approved"
        : status === LawyerVerificationStatus.SUSPENDED
        ? "Advocate Listing Suspended"
        : "Bar Council Accreditation Rejected",
      message: isApproved
        ? `Your Bar Council profile (${existing.barCouncilNumber}) has been verified and is now live in the public directory.`
        : `Your Bar Council verification was ${status.toLowerCase()}.${notes ? ` Reason: ${notes}` : " Please review your documents and re-submit."}`,
      link: isApproved ? "/lawyer/dashboard" : "/lawyer/onboarding",
    });

    // Invalidate Admin Dashboard metrics cache so KPIs stay real-time
    try {
      await redis.del("cache:admin:dashboard:metrics");
    } catch {
      // Non-blocking
    }

    return sendSuccess(res, updated, `Lawyer verification status updated to ${status}`);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});
