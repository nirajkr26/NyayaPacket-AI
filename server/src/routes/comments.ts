import express, { Router } from "express";
import { z } from "zod";
import path from "path";
import { CommentVisibility, UserRole } from "@prisma/client";
import { authenticate } from "../middleware/authenticate.js";
import { canAccessCase } from "../services/authz/canAccessCase.js";
import { sendError, sendSuccess } from "../utils/response.js";
import { prisma } from "../lib/prisma.js";
import { uploadBufferToS3, getObjectBuffer } from "../services/storage/s3Client.js";

export const commentsRouter = Router({ mergeParams: true });

commentsRouter.use(authenticate);

const createCommentSchema = z
  .object({
    content: z.string().max(5000).optional().default(""),
    visibility: z
      .enum([
        CommentVisibility.SHARED_WITH_CITIZEN,
        CommentVisibility.PRIVATE_LAWYER_NOTE,
      ])
      .default(CommentVisibility.SHARED_WITH_CITIZEN),
    attachmentKey: z.string().min(5).max(500).optional().nullable(),
    attachmentName: z.string().min(1).max(255).optional().nullable(),
    attachmentMimeType: z.string().min(1).max(120).optional().nullable(),
    attachmentSize: z.number().int().positive().optional().nullable(),
  })
  .refine((d) => d.content.trim().length > 0 || Boolean(d.attachmentKey), {
    message: "Comment content or attachment is required",
  });

/**
 * POST /api/v1/cases/:caseId/comments/attachment
 * Upload a file attachment for the collaboration discussion thread
 */
commentsRouter.post(
  "/attachment",
  express.raw({ type: ["*/*"], limit: "25mb" }),
  async (req, res) => {
    const params = req.params as Record<string, string>;
    const caseId = (params["caseId"] || params["id"]) as string;
    const user = req.user!;

    const access = await canAccessCase({
      user,
      caseId,
      scope: "COMMENT_ON_CASE",
    });

    if (!access.allowed) {
      return sendError(
        res,
        access.code || "FORBIDDEN",
        access.reason || "Access denied",
        access.statusCode || 403
      );
    }

    const rawName = (req.headers["x-file-name"] as string) || (req.query.fileName as string) || "attachment.bin";
    const originalName = decodeURIComponent(rawName).slice(0, 200);
    const safeBase = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, "_");
    const mimeType =
      ((req.headers["content-type"] as string) || "application/octet-stream").split(";")[0]?.trim() ||
      "application/octet-stream";

    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || "");
    if (buffer.length === 0) {
      return sendError(res, "EMPTY_FILE", "Attachment file cannot be empty", 400);
    }

    try {
      const storageKey = `cases/${caseId}/comments/${Date.now()}-${safeBase}`;
      await uploadBufferToS3(storageKey, buffer, mimeType);

      return sendSuccess(
        res,
        {
          attachmentKey: storageKey,
          attachmentName: originalName,
          attachmentMimeType: mimeType,
          attachmentSize: buffer.length,
        },
        "Discussion attachment uploaded",
        201
      );
    } catch (err: any) {
      return sendError(res, "UPLOAD_FAILED", err.message || "Failed to upload attachment", 500);
    }
  }
);

/**
 * POST /api/v1/cases/:caseId/comments
 * Add a comment or private lawyer note (with optional file attachment)
 */
commentsRouter.post("/", async (req, res) => {
  const params = req.params as Record<string, string>;
  const caseId = (params["caseId"] || params["id"]) as string;
  const user = req.user!;

  const access = await canAccessCase({
    user,
    caseId,
    scope: "COMMENT_ON_CASE",
  });

  if (!access.allowed) {
    return sendError(res, access.code || "FORBIDDEN", access.reason || "Access denied", access.statusCode || 403);
  }

  const parse = createCommentSchema.safeParse(req.body);
  if (!parse.success) {
    return sendError(res, "VALIDATION_ERROR", "Invalid comment data", 400, parse.error.format());
  }

  const {
    content,
    visibility,
    attachmentKey,
    attachmentName,
    attachmentMimeType,
    attachmentSize,
  } = parse.data;

  // Security rule: Citizens cannot create private lawyer notes
  if (user.role === UserRole.CITIZEN && visibility === CommentVisibility.PRIVATE_LAWYER_NOTE) {
    return sendError(res, "FORBIDDEN", "Citizens cannot create private lawyer notes", 403);
  }

  if (attachmentKey && !attachmentKey.startsWith(`cases/${caseId}/comments/`)) {
    return sendError(res, "FORBIDDEN", "Invalid attachment storage key for this case", 403);
  }

  try {
    let lawyerProfileId: string | null = null;
    if (user.role === UserRole.LAWYER) {
      const profile = await prisma.lawyerProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      lawyerProfileId = profile?.id || null;
    }

    const comment = await prisma.caseComment.create({
      data: {
        caseId,
        authorId: user.id,
        lawyerProfileId,
        content: content.trim(),
        visibility,
        attachmentKey: attachmentKey || null,
        attachmentName: attachmentName || null,
        attachmentMimeType: attachmentMimeType || null,
        attachmentSize: attachmentSize || null,
      },
      include: {
        author: {
          select: { id: true, fullName: true, role: true },
        },
      },
    });

    return sendSuccess(res, comment, "Comment added successfully", 201);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/cases/:caseId/comments
 * Retrieve case comments with visibility filtering
 */
commentsRouter.get("/", async (req, res) => {
  const params = req.params as Record<string, string>;
  const caseId = (params["caseId"] || params["id"]) as string;
  const user = req.user!;

  const access = await canAccessCase({
    user,
    caseId,
    scope: "VIEW_CASE_SUMMARY",
  });

  if (!access.allowed) {
    return sendError(res, access.code || "FORBIDDEN", access.reason || "Access denied", access.statusCode || 403);
  }

  try {
    const where: any = { caseId };
    if (user.role === UserRole.CITIZEN) {
      where.visibility = CommentVisibility.SHARED_WITH_CITIZEN;
    }

    const comments = await prisma.caseComment.findMany({
      where,
      include: {
        author: {
          select: { id: true, fullName: true, role: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return sendSuccess(res, comments);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/cases/:caseId/comments/:commentId/attachment
 * Stream attachment file for a discussion comment
 */
commentsRouter.get("/:commentId/attachment", async (req, res) => {
  const params = req.params as Record<string, string>;
  const caseId = (params["caseId"] || params["id"]) as string;
  const commentId = params["commentId"] as string;
  const user = req.user!;

  const access = await canAccessCase({
    user,
    caseId,
    scope: "VIEW_CASE_SUMMARY",
  });

  if (!access.allowed) {
    return sendError(res, access.code || "FORBIDDEN", access.reason || "Access denied", access.statusCode || 403);
  }

  try {
    const comment = await prisma.caseComment.findUnique({
      where: { id: commentId },
    });

    if (!comment || comment.caseId !== caseId || !comment.attachmentKey) {
      return sendError(res, "NOT_FOUND", "Attachment not found", 404);
    }

    if (user.role === UserRole.CITIZEN && comment.visibility === CommentVisibility.PRIVATE_LAWYER_NOTE) {
      return sendError(res, "FORBIDDEN", "Access denied to private lawyer attachment", 403);
    }

    const fileData = await getObjectBuffer(comment.attachmentKey);
    if (!fileData) {
      return sendError(res, "FILE_NOT_FOUND", "Attachment binary could not be retrieved", 404);
    }

    res.setHeader("Content-Type", comment.attachmentMimeType || fileData.contentType || "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${(comment.attachmentName || "attachment").replace(/"/g, "")}"`
    );
    return res.send(fileData.buffer);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});
