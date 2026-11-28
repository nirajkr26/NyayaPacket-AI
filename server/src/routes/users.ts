import express, { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/authenticate.js";
import { prisma } from "../lib/prisma.js";
import { sendError, sendSuccess } from "../utils/response.js";
import { ValidationError } from "../utils/errors.js";
import { uploadBufferToS3, getObjectBuffer } from "../services/storage/s3Client.js";
import { clearUserCache } from "../services/auth/userProvisioner.js";
import { logAuditEvent } from "../services/audit/auditLogger.js";

export const usersRouter = Router();

const ALLOWED_AVATAR_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
};

function normalizeIndianPhone(raw: string | null | undefined): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withoutPrefix = trimmed.startsWith("+91") ? trimmed.slice(3) : trimmed;
  const digits = withoutPrefix.replace(/\D/g, "");
  return `+91${digits}`;
}

function formatPersonName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) =>
      word.replace(/([^\s.-]+)/g, (part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    )
    .join(" ");
}

const PERSON_NAME_REGEX = /^[\p{L}][\p{L}\s.'-]{1,99}$/u;

const updateUserSchema = z.object({
  fullName: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, " "))
    .refine((v) => v.length >= 2, "Full name must be at least 2 characters")
    .refine((v) => v.length <= 100, "Full name cannot exceed 100 characters")
    .refine(
      (v) => PERSON_NAME_REGEX.test(v),
      "Full name may only contain letters, spaces, periods, hyphens, and apostrophes"
    )
    .optional(),
  phone: z
    .union([
      z.literal(""),
      z.string().trim().refine((val) => {
        const withoutPrefix = val.startsWith("+91") ? val.slice(3) : val;
        const digits = withoutPrefix.replace(/\D/g, "");
        return /^\d{10}$/.test(digits);
      }, "Phone number must be exactly 10 digits (with +91 Indian prefix)"),
    ])
    .optional()
    .nullable(),
  profileImage: z
    .string()
    .refine(
      (v) => v.startsWith("/api/v1/users/") || /^https?:\/\//i.test(v),
      "Profile image must be a valid URL or avatar path"
    )
    .optional()
    .nullable(),
});

/**
 * GET /api/v1/users/me
 * Returns full profile of the authenticated user
 */
usersRouter.get("/me", authenticate, (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    return sendSuccess(res, user, "User profile retrieved");
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/v1/users/me
 * Updates allowed profile fields (fullName, phone, profileImage)
 * Rejects/ignores attempts to modify role, authUserId, or account status.
 */
usersRouter.patch("/me", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parseResult = updateUserSchema.safeParse(req.body);
    if (!parseResult.success) {
      throw new ValidationError("Invalid profile update payload", parseResult.error.format());
    }

    const { fullName, phone, profileImage } = parseResult.data;
    const currentUser = req.user!;

    const dataToUpdate: Record<string, any> = {};
    if (fullName !== undefined) dataToUpdate.fullName = formatPersonName(fullName);
    if (phone !== undefined) dataToUpdate.phone = normalizeIndianPhone(phone);
    if (profileImage !== undefined) dataToUpdate.profileImage = profileImage;

    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: dataToUpdate,
      include: { lawyerProfile: true },
    });

    await clearUserCache(currentUser.authUserId);
    await logAuditEvent({
      actorId: currentUser.id,
      action: "USER_PROFILE_UPDATED",
      resourceType: "USER",
      resourceId: currentUser.id,
      metadata: { updatedFields: Object.keys(dataToUpdate) },
    });

    return sendSuccess(res, updatedUser, "Profile updated successfully");
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/users/me/avatar
 * Uploads profile picture binary (PNG/JPG/WEBP, max 5MB) to private S3 and updates user.profileImage
 */
usersRouter.post(
  "/me/avatar",
  authenticate,
  express.raw({ type: ["image/*"], limit: "5mb" }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const currentUser = req.user!;
      const contentType = ((req.headers["content-type"] || "").split(";")[0] ?? "").trim().toLowerCase();
      const ext = ALLOWED_AVATAR_TYPES[contentType];
      if (!ext) {
        return sendError(
          res,
          "INVALID_FILE_TYPE",
          "Only PNG, JPG, or WEBP images are supported for profile photos.",
          400
        );
      }

      const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || "");
      if (bodyBuffer.length === 0) {
        return sendError(res, "EMPTY_FILE", "Uploaded image file is empty.", 400);
      }

      const ts = Date.now();
      const storageKey = `avatars/${currentUser.id}-${ts}.${ext}`;
      await uploadBufferToS3(storageKey, bodyBuffer, contentType);

      const avatarUrl = `/api/v1/users/${currentUser.id}/avatar?key=${encodeURIComponent(storageKey)}`;
      const updatedUser = await prisma.user.update({
        where: { id: currentUser.id },
        data: { profileImage: avatarUrl },
        include: { lawyerProfile: true },
      });

      await clearUserCache(currentUser.authUserId);
      await logAuditEvent({
        actorId: currentUser.id,
        action: "USER_AVATAR_UPDATED",
        resourceType: "USER",
        resourceId: currentUser.id,
        metadata: { storageKey, bytes: bodyBuffer.length },
      });

      return sendSuccess(res, updatedUser, "Profile photo uploaded successfully");
    } catch (err) {
      next(err);
    }
  }
);

/**
 * DELETE /api/v1/users/me/avatar
 * Removes the current user's profile picture
 */
usersRouter.delete("/me/avatar", authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const currentUser = req.user!;
    const updatedUser = await prisma.user.update({
      where: { id: currentUser.id },
      data: { profileImage: null },
      include: { lawyerProfile: true },
    });

    await clearUserCache(currentUser.authUserId);
    await logAuditEvent({
      actorId: currentUser.id,
      action: "USER_AVATAR_REMOVED",
      resourceType: "USER",
      resourceId: currentUser.id,
      metadata: {},
    });

    return sendSuccess(res, updatedUser, "Profile photo removed successfully");
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/users/:userId/avatar
 * Streams user profile photo from private S3 for <img> rendering
 */
usersRouter.get("/:userId/avatar", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.params.userId as string;
    const requestedKey = typeof req.query.key === "string" ? req.query.key : "";

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { profileImage: true },
    });

    if (!user?.profileImage) {
      return sendError(res, "NOT_FOUND", "Profile photo not found", 404);
    }

    let storageKey = requestedKey;
    if (!storageKey && user.profileImage.includes("key=")) {
      const idx = user.profileImage.indexOf("key=");
      storageKey = decodeURIComponent(user.profileImage.slice(idx + 4).split("&")[0] ?? "");
    }

    if (!storageKey || !storageKey.startsWith(`avatars/${userId}-`)) {
      return sendError(res, "FORBIDDEN", "Invalid avatar key", 403);
    }

    const file = await getObjectBuffer(storageKey);
    if (!file) {
      return sendError(res, "NOT_FOUND", "Avatar binary not found", 404);
    }

    res.setHeader("Content-Type", file.contentType || "image/png");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    return res.send(file.buffer);
  } catch (err) {
    next(err);
  }
});
