import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { prisma, withDbRetry } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { sendSuccess } from "../utils/response.js";

export const categoriesRouter = Router();

const CATEGORIES_CACHE_KEY = "cache:categories:active";
const CATEGORIES_CACHE_TTL_SEC = 3600; // 1 hour

/**
 * GET /api/v1/categories
 * Returns active case dispute categories (cached in Redis)
 */
categoriesRouter.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    // 1. Try Redis cache first (ignore empty cached arrays)
    try {
      const cached = await redis.get(CATEGORIES_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sendSuccess(res, parsed, "Case categories retrieved successfully (cached)");
        }
      }
    } catch {
      // Continue to DB if Redis lookup fails
    }

    // 2. Fetch from DB with retry
    const categories = await withDbRetry((client) =>
      client.caseCategory.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
        },
      })
    );

    // 3. Cache non-empty result in background
    if (categories.length > 0) {
      try {
        await redis.setex(CATEGORIES_CACHE_KEY, CATEGORIES_CACHE_TTL_SEC, JSON.stringify(categories));
      } catch {
        // Silent cache write error
      }
    }

    return sendSuccess(res, categories, "Case categories retrieved successfully");
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/categories/practice-areas
 * Returns all advocate practice areas
 */
categoriesRouter.get("/practice-areas", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const areas = await withDbRetry((client) =>
      client.practiceArea.findMany({
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
        },
      })
    );
    return sendSuccess(res, areas, "Practice areas retrieved successfully");
  } catch (err) {
    next(err);
  }
});
