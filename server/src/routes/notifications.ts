import { Router } from "express";
import { ActionItemStatus } from "@prisma/client";
import { authenticate } from "../middleware/authenticate.js";
import { sendError, sendSuccess } from "../utils/response.js";
import { prisma } from "../lib/prisma.js";
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../services/notification/notificationService.js";

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

async function ensureActionItemDueReminders(userId: string) {
  try {
    const horizon = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const lookback = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const dueItems = await prisma.actionItem.findMany({
      where: {
        status: { in: [ActionItemStatus.TODO, ActionItemStatus.IN_PROGRESS] },
        dueDate: { lte: horizon },
        OR: [{ assignedToId: userId }, { case: { ownerId: userId } }],
      },
      include: {
        case: { select: { id: true, caseNumber: true } },
      },
      take: 10,
    });

    if (dueItems.length === 0) return;

    const recentReminders = await prisma.notification.findMany({
      where: {
        userId,
        type: "ACTION_ITEM",
        createdAt: { gte: lookback },
      },
      select: { message: true },
    });

    for (const item of dueItems) {
      const marker = `[${item.case.caseNumber}] "${item.title}"`;
      const alreadyNotified = recentReminders.some((n) => n.message.includes(marker));
      if (alreadyNotified) continue;

      const dueStr = item.dueDate
        ? item.dueDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : "soon";
      const isOverdue = item.dueDate ? item.dueDate.getTime() < Date.now() : false;

      await prisma.notification.create({
        data: {
          userId,
          type: "ACTION_ITEM",
          title: isOverdue ? "Action Item Overdue" : "Action Plan Deadline Approaching",
          message: `Task ${marker} is due ${isOverdue ? `(was due ${dueStr})` : `on ${dueStr}`}.`,
          link: `/dashboard/cases/${item.caseId}?tab=collaboration`,
        },
      });
    }
  } catch {
    // Non-fatal reminder generation
  }
}

/**
 * GET /api/v1/notifications
 * Get user's notifications and unread count
 */
notificationsRouter.get("/", async (req, res) => {
  const user = req.user!;
  const unreadOnly = req.query["unreadOnly"] === "true";

  try {
    await ensureActionItemDueReminders(user.id);
    const result = await getUserNotifications(user.id, unreadOnly);
    return sendSuccess(res, result.notifications, "Notifications retrieved", 200, undefined);
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});

/**
 * PATCH /api/v1/notifications/:id/read
 * Mark a single notification as read
 */
notificationsRouter.patch("/:id/read", async (req, res) => {
  const user = req.user!;
  const notificationId = req.params["id"] as string;

  try {
    const updated = await markNotificationAsRead(user.id, notificationId);
    return sendSuccess(res, updated, "Notification marked as read");
  } catch (err: any) {
    return sendError(res, "NOTIFICATION_NOT_FOUND", err.message, 404);
  }
});

/**
 * POST /api/v1/notifications/mark-all-read
 * Mark all user notifications as read
 */
notificationsRouter.post("/mark-all-read", async (req, res) => {
  const user = req.user!;

  try {
    const result = await markAllNotificationsAsRead(user.id);
    return sendSuccess(res, result, "All notifications marked as read");
  } catch (err: any) {
    return sendError(res, "INTERNAL_SERVER_ERROR", err.message, 500);
  }
});
