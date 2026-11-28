import { Router } from "express";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/rbac.js";
import { sendError, sendSuccess } from "../utils/response.js";
import { prisma, withDbRetry } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { logAuditEvent } from "../services/audit/auditLogger.js";
import { evidenceQueue } from "../queues/evidenceQueue.js";
import { aiAnalysisQueue } from "../queues/aiAnalysisQueue.js";
import { pdfQueue } from "../queues/pdfQueue.js";
import { clearUserCache } from "../services/auth/userProvisioner.js";

export const adminRouter = Router();

adminRouter.use(authenticate);
adminRouter.use(requireAdmin);

const userStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().optional(),
});

const ADMIN_METRICS_CACHE_KEY = "cache:admin:dashboard:metrics";
const ADMIN_METRICS_CACHE_TTL_SEC = 20; // 20 seconds TTL

/**
 * GET /api/v1/admin/dashboard/metrics
 * System-wide statistics across users, cases, consultations, and packets
 */
adminRouter.get("/dashboard/metrics", async (_req, res) => {
  try {
    // 1. Try Redis cache if outside test environment
    if (process.env.NODE_ENV !== "test") {
      try {
        const cached = await redis.get(ADMIN_METRICS_CACHE_KEY);
        if (cached) {
          return sendSuccess(res, JSON.parse(cached), "Metrics retrieved successfully (cached)");
        }
      } catch {
        // Fall back to DB
      }
    }

    const [
      totalUsers,
      citizensCount,
      lawyersCount,
      adminsCount,
      activeUsersCount,
      totalCases,
      casesByStatus,
      totalConsultations,
      consultationsByStatus,
      totalPackets,
      lawyerVerifications,
    ] = await withDbRetry((client) =>
      Promise.all([
        client.user.count(),
        client.user.count({ where: { role: UserRole.CITIZEN } }),
        client.user.count({ where: { role: UserRole.LAWYER } }),
        client.user.count({ where: { role: UserRole.ADMIN } }),
        client.user.count({ where: { isActive: true } }),
        client.case.count(),
        client.case.groupBy({ by: ["status"], _count: { id: true } }),
        client.consultationRequest.count(),
        client.consultationRequest.groupBy({ by: ["status"], _count: { id: true } }),
        client.packetGeneration.count(),
        client.lawyerProfile.groupBy({ by: ["verificationStatus"], _count: { id: true } }),
      ])
    );

    const payload = {
      users: {
        total: totalUsers,
        citizens: citizensCount,
        lawyers: lawyersCount,
        admins: adminsCount,
        active: activeUsersCount,
        suspended: totalUsers - activeUsersCount,
      },
      cases: {
        total: totalCases,
        byStatus: Object.fromEntries(casesByStatus.map((c) => [c.status, c._count.id])),
      },
      consultations: {
        total: totalConsultations,
        byStatus: Object.fromEntries(
          consultationsByStatus.map((c) => [c.status, c._count.id])
        ),
      },
      packets: {
        total: totalPackets,
      },
      lawyerVerifications: Object.fromEntries(
        lawyerVerifications.map((l) => [l.verificationStatus, l._count.id])
      ),
    };

    if (process.env.NODE_ENV !== "test") {
      try {
        await redis.setex(ADMIN_METRICS_CACHE_KEY, ADMIN_METRICS_CACHE_TTL_SEC, JSON.stringify(payload));
      } catch {
        // Silent error
      }
    }

    return sendSuccess(res, payload);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/users
 * User directory with filtering and pagination
 */
adminRouter.get("/users", async (req, res) => {
  const page = Math.max(1, parseInt(req.query["page"] as string, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query["limit"] as string, 10) || 20));
  const skip = (page - 1) * limit;

  const role = req.query["role"] as UserRole | undefined;
  const search = req.query["search"] as string | undefined;
  const isActive =
    req.query["isActive"] !== undefined ? req.query["isActive"] === "true" : undefined;

  const where: any = {};
  if (role) where.role = role;
  if (isActive !== undefined) where.isActive = isActive;
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ];
  }

  try {
    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          authUserId: true,
          email: true,
          fullName: true,
          phone: true,
          profileImage: true,
          role: true,
          isActive: true,
          createdAt: true,
          lawyerProfile: {
            select: {
              id: true,
              barCouncilNumber: true,
              verificationStatus: true,
            },
          },
          _count: {
            select: { cases: true, consultationRequests: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return sendSuccess(res, users, "Users retrieved", 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/users/:id
 * Detailed user profile & metadata view for Admin (privacy-safe: no citizen evidence/statements)
 */
adminRouter.get("/users/:id", async (req, res) => {
  try {
    const id = req.params.id as string;
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        authUserId: true,
        email: true,
        fullName: true,
        phone: true,
        profileImage: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        lawyerProfile: {
          select: {
            id: true,
            barCouncilNumber: true,
            stateBarCouncil: true,
            enrollmentYear: true,
            experienceYears: true,
            city: true,
            state: true,
            bio: true,
            languages: true,
            verificationStatus: true,
            isListed: true,
            isAvailable: true,
            consultationOnline: true,
            consultationInPerson: true,
            practiceAreas: {
              include: { practiceArea: true },
            },
          },
        },
        cases: {
          select: {
            id: true,
            caseNumber: true,
            title: true,
            status: true,
            priority: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 8,
        },
        auditLogs: {
          select: {
            id: true,
            action: true,
            resourceType: true,
            resourceId: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 8,
        },
        _count: {
          select: {
            cases: true,
            consultationRequests: true,
            grantsCreated: true,
            auditLogs: true,
          },
        },
      },
    });

    if (!user) {
      return sendError(res, "NOT_FOUND", "User account not found", 404);
    }

    return sendSuccess(res, user, "User profile retrieved");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * PATCH /api/v1/admin/users/:id/status
 * Suspend or reactivate user account
 */
adminRouter.patch("/users/:id/status", async (req, res) => {
  const targetUserId = req.params["id"] as string;
  const admin = req.user!;

  if (targetUserId === admin.id) {
    return sendError(res, "INVALID_OPERATION", "Cannot suspend own admin account", 400);
  }

  const parse = userStatusSchema.safeParse(req.body);
  if (!parse.success) {
    return sendError(res, "VALIDATION_ERROR", "Invalid status payload", 400, parse.error.format());
  }

  const { isActive, reason } = parse.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!user) {
      return sendError(res, "USER_NOT_FOUND", "Target user not found", 404);
    }

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { isActive },
      select: { id: true, fullName: true, email: true, role: true, isActive: true },
    });

    clearUserCache(user.authUserId);
    try {
      await redis.del(ADMIN_METRICS_CACHE_KEY);
    } catch {
      // Non-blocking
    }

    // Write audit log
    await logAuditEvent({
      actorId: admin.id,
      action: isActive ? "REACTIVATE_USER" : "SUSPEND_USER",
      resourceType: "User",
      resourceId: targetUserId,
      metadata: {
        reason: reason || (isActive ? "Account reactivated by admin" : "Account suspended by admin"),
        targetEmail: user.email,
        targetRole: user.role,
      },
    });

    return sendSuccess(
      res,
      updated,
      `User account ${isActive ? "reactivated" : "suspended"} successfully`
    );
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/cases
 * Case metadata monitoring with Admin Privacy Guard (no evidence files or raw transcripts)
 */
adminRouter.get("/cases", async (req, res) => {
  const page = Math.max(1, parseInt(req.query["page"] as string, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query["limit"] as string, 10) || 20));
  const skip = (page - 1) * limit;

  const status = req.query["status"] as string | undefined;
  const search = req.query["search"] as string | undefined;

  const where: any = {};
  if (status) where.status = status;
  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { caseNumber: { contains: term, mode: "insensitive" } },
    ];
  }

  try {
    const [total, cases] = await Promise.all([
      prisma.case.count({ where }),
      prisma.case.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true,
          caseNumber: true,
          title: true,
          status: true,
          priority: true,
          createdAt: true,
          category: { select: { name: true, slug: true } },
          owner: { select: { id: true, fullName: true, email: true } },
          _count: {
            select: { evidence: true, packets: true, consultationRequests: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return sendSuccess(res, cases, "Case metadata retrieved", 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/audit-logs
 * System audit log explorer
 */
adminRouter.get("/audit-logs", async (req, res) => {
  const page = Math.max(1, parseInt(req.query["page"] as string, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query["limit"] as string, 10) || 25));
  const skip = (page - 1) * limit;

  const action = req.query["action"] as string | undefined;
  const resourceType = req.query["resourceType"] as string | undefined;

  const where: any = {};
  if (action) where.action = action;
  if (resourceType) where.resourceType = resourceType;

  try {
    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        include: {
          actor: { select: { id: true, fullName: true, email: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return sendSuccess(res, logs, "Audit logs retrieved", 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/queues/status
 * BullMQ background processing queue status
 */
adminRouter.get("/queues/status", async (_req, res) => {
  try {
    const [evidenceCounts, aiCounts, pdfCounts] = await Promise.all([
      evidenceQueue.getJobCounts("waiting", "active", "completed", "failed"),
      aiAnalysisQueue.getJobCounts("waiting", "active", "completed", "failed"),
      pdfQueue.getJobCounts("waiting", "active", "completed", "failed"),
    ]);

    return sendSuccess(res, {
      evidenceQueue: evidenceCounts,
      aiAnalysisQueue: aiCounts,
      pdfQueue: pdfCounts,
    });
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

// ---------------- TAXONOMY MANAGEMENT (CASE CATEGORIES & PRACTICE AREAS) ----------------

function slugifyLabel(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function invalidateTaxonomyCaches() {
  try {
    await redis.del("cache:categories:active", ADMIN_METRICS_CACHE_KEY);
  } catch {
    // Non-fatal cache invalidation failure
  }
}

const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(100),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

const createPracticeAreaSchema = z.object({
  name: z.string().trim().min(2, "Practice area name must be at least 2 characters").max(100),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional().nullable(),
});

const updatePracticeAreaSchema = createPracticeAreaSchema.partial();

/**
 * GET /api/v1/admin/categories
 * List all dispute categories (active & inactive) with linked case counts
 */
adminRouter.get("/categories", async (_req, res) => {
  try {
    const categories = await withDbRetry((client) =>
      client.caseCategory.findMany({
        orderBy: { name: "asc" },
        include: {
          _count: { select: { cases: true } },
        },
      })
    );
    return sendSuccess(res, categories, "Case categories retrieved");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * POST /api/v1/admin/categories
 * Create a new dispute category
 */
adminRouter.post("/categories", async (req, res) => {
  try {
    const parsed = createCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, "VALIDATION_ERROR", "Invalid category payload", 400, parsed.error.flatten());
    }

    const { name, description, isActive } = parsed.data;
    const slug = slugifyLabel(parsed.data.slug || name);
    if (!slug) {
      return sendError(res, "VALIDATION_ERROR", "A valid slug could not be derived from the name", 400);
    }

    const existing = await prisma.caseCategory.findFirst({
      where: { OR: [{ name: { equals: name, mode: "insensitive" } }, { slug }] },
    });
    if (existing) {
      return sendError(res, "CONFLICT", "A dispute category with this name or slug already exists", 409);
    }

    const created = await prisma.caseCategory.create({
      data: { name, slug, description: description || null, isActive },
      include: { _count: { select: { cases: true } } },
    });

    await invalidateTaxonomyCaches();

    await logAuditEvent({
      actorId: req.user!.id,
      action: "CASE_CATEGORY_CREATED",
      resourceType: "CASE_CATEGORY",
      resourceId: created.id,
      metadata: { name: created.name, slug: created.slug, isActive: created.isActive },
    });

    return sendSuccess(res, created, "Case category created successfully", 201);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * PATCH /api/v1/admin/categories/:id
 * Update dispute category metadata or active status
 */
adminRouter.patch("/categories/:id", async (req, res) => {
  try {
    const id = req.params.id as string;
    const parsed = updateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, "VALIDATION_ERROR", "Invalid category update payload", 400, parsed.error.flatten());
    }

    const existing = await prisma.caseCategory.findUnique({ where: { id } });
    if (!existing) {
      return sendError(res, "NOT_FOUND", "Case category not found", 404);
    }

    const nextSlug = parsed.data.slug !== undefined ? slugifyLabel(parsed.data.slug) : undefined;
    if (parsed.data.slug !== undefined && !nextSlug) {
      return sendError(res, "VALIDATION_ERROR", "Invalid slug", 400);
    }

    if (parsed.data.name || nextSlug) {
      const conflict = await prisma.caseCategory.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(parsed.data.name ? [{ name: { equals: parsed.data.name, mode: "insensitive" as const } }] : []),
            ...(nextSlug ? [{ slug: nextSlug }] : []),
          ],
        },
      });
      if (conflict) {
        return sendError(res, "CONFLICT", "Another category already uses this name or slug", 409);
      }
    }

    const updated = await prisma.caseCategory.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      },
      include: { _count: { select: { cases: true } } },
    });

    await invalidateTaxonomyCaches();

    await logAuditEvent({
      actorId: req.user!.id,
      action: "CASE_CATEGORY_UPDATED",
      resourceType: "CASE_CATEGORY",
      resourceId: updated.id,
      metadata: { name: updated.name, slug: updated.slug, isActive: updated.isActive },
    });

    return sendSuccess(res, updated, "Case category updated successfully");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * DELETE /api/v1/admin/categories/:id
 * Delete an unused dispute category (blocked if cases reference it)
 */
adminRouter.delete("/categories/:id", async (req, res) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.caseCategory.findUnique({
      where: { id },
      include: { _count: { select: { cases: true } } },
    });
    if (!existing) {
      return sendError(res, "NOT_FOUND", "Case category not found", 404);
    }
    if (existing._count.cases > 0) {
      return sendError(
        res,
        "CONFLICT",
        `Cannot delete category linked to ${existing._count.cases} case(s). Deactivate it instead.`,
        409
      );
    }

    await prisma.caseCategory.delete({ where: { id } });
    await invalidateTaxonomyCaches();

    await logAuditEvent({
      actorId: req.user!.id,
      action: "CASE_CATEGORY_DELETED",
      resourceType: "CASE_CATEGORY",
      resourceId: id,
      metadata: { name: existing.name, slug: existing.slug },
    });

    return sendSuccess(res, { id }, "Case category deleted successfully");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * GET /api/v1/admin/practice-areas
 * List all advocate practice areas with linked lawyer counts
 */
adminRouter.get("/practice-areas", async (_req, res) => {
  try {
    const areas = await withDbRetry((client) =>
      client.practiceArea.findMany({
        orderBy: { name: "asc" },
        include: {
          _count: { select: { lawyers: true } },
        },
      })
    );
    return sendSuccess(res, areas, "Practice areas retrieved");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * POST /api/v1/admin/practice-areas
 * Create a new advocate practice area
 */
adminRouter.post("/practice-areas", async (req, res) => {
  try {
    const parsed = createPracticeAreaSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, "VALIDATION_ERROR", "Invalid practice area payload", 400, parsed.error.flatten());
    }

    const { name, description } = parsed.data;
    const slug = slugifyLabel(parsed.data.slug || name);
    if (!slug) {
      return sendError(res, "VALIDATION_ERROR", "A valid slug could not be derived from the name", 400);
    }

    const existing = await prisma.practiceArea.findFirst({
      where: { OR: [{ name: { equals: name, mode: "insensitive" } }, { slug }] },
    });
    if (existing) {
      return sendError(res, "CONFLICT", "A practice area with this name or slug already exists", 409);
    }

    const created = await prisma.practiceArea.create({
      data: { name, slug, description: description || null },
      include: { _count: { select: { lawyers: true } } },
    });

    await logAuditEvent({
      actorId: req.user!.id,
      action: "PRACTICE_AREA_CREATED",
      resourceType: "PRACTICE_AREA",
      resourceId: created.id,
      metadata: { name: created.name, slug: created.slug },
    });

    return sendSuccess(res, created, "Practice area created successfully", 201);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * PATCH /api/v1/admin/practice-areas/:id
 * Update an advocate practice area
 */
adminRouter.patch("/practice-areas/:id", async (req, res) => {
  try {
    const id = req.params.id as string;
    const parsed = updatePracticeAreaSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, "VALIDATION_ERROR", "Invalid practice area update payload", 400, parsed.error.flatten());
    }

    const existing = await prisma.practiceArea.findUnique({ where: { id } });
    if (!existing) {
      return sendError(res, "NOT_FOUND", "Practice area not found", 404);
    }

    const nextSlug = parsed.data.slug !== undefined ? slugifyLabel(parsed.data.slug) : undefined;
    if (parsed.data.slug !== undefined && !nextSlug) {
      return sendError(res, "VALIDATION_ERROR", "Invalid slug", 400);
    }

    const updated = await prisma.practiceArea.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
      },
      include: { _count: { select: { lawyers: true } } },
    });

    await logAuditEvent({
      actorId: req.user!.id,
      action: "PRACTICE_AREA_UPDATED",
      resourceType: "PRACTICE_AREA",
      resourceId: updated.id,
      metadata: { name: updated.name, slug: updated.slug },
    });

    return sendSuccess(res, updated, "Practice area updated successfully");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * DELETE /api/v1/admin/practice-areas/:id
 * Delete an unused practice area
 */
adminRouter.delete("/practice-areas/:id", async (req, res) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.practiceArea.findUnique({
      where: { id },
      include: { _count: { select: { lawyers: true } } },
    });
    if (!existing) {
      return sendError(res, "NOT_FOUND", "Practice area not found", 404);
    }
    if (existing._count.lawyers > 0) {
      return sendError(
        res,
        "CONFLICT",
        `Cannot delete practice area linked to ${existing._count.lawyers} advocate profile(s).`,
        409
      );
    }

    await prisma.practiceArea.delete({ where: { id } });

    await logAuditEvent({
      actorId: req.user!.id,
      action: "PRACTICE_AREA_DELETED",
      resourceType: "PRACTICE_AREA",
      resourceId: id,
      metadata: { name: existing.name, slug: existing.slug },
    });

    return sendSuccess(res, { id }, "Practice area deleted successfully");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});
