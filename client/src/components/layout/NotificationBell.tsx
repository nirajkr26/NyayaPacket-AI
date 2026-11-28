import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Clock, FileText, UserCheck, Scale, ArrowUpRight } from "lucide-react";
import { api } from "../../lib/apiClient";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Skeleton } from "../ui/Skeleton";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

function formatNotificationTime(isoString: string) {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return new Date(isoString).toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const { data: notifications = [], isLoading } = useQuery<NotificationItem[]>({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await api.get("/notifications");
      return res.data || [];
    },
    refetchInterval: 30000,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.patch(`/notifications/${id}/read`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/notifications/mark-all-read");
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    if (item.link) {
      setOpen(false);
      navigate(item.link);
    }
  };

  const getIconBadge = (type: string) => {
    switch (type) {
      case "CONSULTATION":
        return (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <UserCheck className="w-4 h-4" aria-hidden="true" />
          </div>
        );
      case "CASE_UPDATE":
        return (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <FileText className="w-4 h-4" aria-hidden="true" />
          </div>
        );
      case "LAWYER_VERIFICATION":
        return (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <Scale className="w-4 h-4" aria-hidden="true" />
          </div>
        );
      default:
        return (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground border border-border">
            <Bell className="w-4 h-4" aria-hidden="true" />
          </div>
        );
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="true"
        title="Notifications"
        className="relative rounded-xl border border-transparent hover:border-border"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-accent text-[9px] font-extrabold text-accent-foreground ring-2 ring-card tabular-nums shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div
          role="region"
          aria-label="Notifications panel"
          className="absolute right-0 mt-2 w-[min(calc(100vw-2rem),24rem)] rounded-2xl border border-border bg-card shadow-2xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.55)] z-50 animate-in fade-in zoom-in-95 duration-150 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border bg-muted/40">
            <div className="flex items-center gap-2">
              <span className="font-heading text-xs font-bold tracking-tight text-foreground">
                Notifications
              </span>
              {unreadCount > 0 && (
                <Badge variant="warning" size="sm" dot>
                  {unreadCount} unread
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => markAllReadMutation.mutate()}
                isLoading={markAllReadMutation.isPending}
                leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
                className="text-foreground hover:text-primary"
              >
                Mark all read
              </Button>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-border/70">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3">
                    <Skeleton variant="default" className="h-8 w-8 shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton variant="text" className="h-3.5 w-2/3" />
                      <Skeleton variant="text" className="h-3 w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-muted-foreground space-y-1.5">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <Bell className="w-4 h-4 opacity-50" aria-hidden="true" />
                </div>
                <p className="text-xs font-semibold text-foreground">All caught up</p>
                <p className="text-[11px] text-muted-foreground">
                  No new case or consultation alerts at this time.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={cn(
                    "w-full p-3.5 hover:bg-muted/50 transition-colors cursor-pointer flex gap-3 text-left focus-visible:outline-none focus-visible:bg-muted/70",
                    !item.isRead && "bg-accent/5 dark:bg-accent/10"
                  )}
                >
                  {getIconBadge(item.type)}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          "text-xs truncate",
                          !item.isRead ? "font-bold text-foreground" : "font-medium text-muted-foreground"
                        )}
                      >
                        {item.title}
                      </p>
                      <span className="text-[10px] text-muted-foreground whitespace-nowrap flex items-center gap-1 tabular-nums shrink-0">
                        <Clock className="w-3 h-3 opacity-60" aria-hidden="true" />
                        {formatNotificationTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>
                    {item.link && (
                      <span className="text-[10px] text-primary dark:text-accent font-semibold inline-flex items-center gap-0.5 pt-0.5">
                        View details <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  {!item.isRead && (
                    <div className="pt-1.5 shrink-0" aria-label="Unread">
                      <div className="w-2 h-2 rounded-full bg-accent" />
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
