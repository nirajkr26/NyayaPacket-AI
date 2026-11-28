import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquare,
  CheckSquare,
  Square,
  Plus,
  Send,
  Calendar,
  User,
  CheckCircle2,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Input } from "../ui/Input";
import { Textarea } from "../ui/Textarea";
import { Skeleton } from "../ui/Skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../ui/Dialog";
import { cn, formatDateTime, formatDate } from "../../lib/utils";

interface Comment {
  id: string;
  caseId: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    role: string;
  };
}

interface ActionItem {
  id: string;
  caseId: string;
  title: string;
  description?: string | null;
  status: "TODO" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  dueDate?: string | null;
  assignedTo?: {
    id: string;
    fullName: string;
  } | null;
  createdAt: string;
}

export function CaseCollaboration({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState("");
  const [showActionModal, setShowActionModal] = useState(false);
  const [actionTitle, setActionTitle] = useState("");
  const [actionDesc, setActionDesc] = useState("");
  const [actionDueDate, setActionDueDate] = useState("");

  // Fetch comments
  const { data: comments, isLoading: commentsLoading, refetch: refetchComments } = useQuery<Comment[]>({
    queryKey: ["case-comments", caseId],
    queryFn: async () => {
      const res = await api.get<Comment[]>(`/cases/${caseId}/comments`);
      return res.data || [];
    },
  });

  // Fetch action items
  const { data: actionItems, isLoading: actionsLoading, refetch: refetchActions } = useQuery<ActionItem[]>({
    queryKey: ["case-action-items", caseId],
    queryFn: async () => {
      const res = await api.get<ActionItem[]>(`/cases/${caseId}/action-items`);
      return res.data || [];
    },
  });

  // Post Comment Mutation
  const postCommentMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cases/${caseId}/comments`, {
        content: newComment.trim(),
        visibility: "SHARED_WITH_CITIZEN",
      });
      return res.data;
    },
    onSuccess: () => {
      setNewComment("");
      refetchComments();
    },
  });

  // Create Action Item Mutation
  const createActionMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cases/${caseId}/action-items`, {
        title: actionTitle.trim(),
        description: actionDesc.trim() || undefined,
        dueDate: actionDueDate || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      setShowActionModal(false);
      setActionTitle("");
      setActionDesc("");
      setActionDueDate("");
      refetchActions();
    },
  });

  // Toggle Action Item Status Mutation
  const toggleActionMutation = useMutation({
    mutationFn: async ({ itemId, currentStatus }: { itemId: string; currentStatus: string }) => {
      const newStatus = currentStatus === "COMPLETED" ? "TODO" : "COMPLETED";
      const res = await api.patch(`/cases/${caseId}/action-items/${itemId}`, {
        status: newStatus,
      });
      return res.data;
    },
    onSuccess: () => {
      refetchActions();
    },
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      {/* SHARED ACTION PLAN */}
      <Card className="flex flex-col justify-between">
        <div>
          <CardHeader
            bordered
            className="pb-4 mb-4"
            action={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowActionModal(true)}
              >
                Add Task
              </Button>
            }
          >
            <CardTitle className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Action Plan Checklist</span>
            </CardTitle>
            <CardDescription>
              Key procedural steps, notices to draft, or filings agreed with your advocate.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {actionsLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} variant="card" className="h-14 w-full" />
                ))}
              </div>
            ) : !actionItems || actionItems.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-border rounded-xl bg-muted/25 text-xs text-muted-foreground">
                No active procedural tasks. Tasks added here keep your legal strategy on schedule.
              </div>
            ) : (
              actionItems.map((item) => {
                const isCompleted = item.status === "COMPLETED";
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isCompleted}
                    onClick={() =>
                      toggleActionMutation.mutate({ itemId: item.id, currentStatus: item.status })
                    }
                    className={cn(
                      "w-full text-left p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                      isCompleted
                        ? "bg-muted/35 border-border/60 opacity-65"
                        : "bg-card border-border hover:border-foreground/25 shadow-2xs"
                    )}
                  >
                    <span className="mt-0.5 shrink-0" aria-hidden="true">
                      {isCompleted ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Square className="w-4 h-4 text-muted-foreground" />
                      )}
                    </span>

                    <div className="space-y-0.5 flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-xs font-semibold text-foreground truncate",
                          isCompleted && "line-through"
                        )}
                      >
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="text-[11px] text-muted-foreground line-clamp-1">
                          {item.description}
                        </p>
                      )}
                      {item.dueDate && (
                        <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1 mt-1 tabular-nums">
                          <Calendar className="w-3 h-3 text-accent" aria-hidden="true" /> Due:{" "}
                          {formatDate(item.dueDate)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </div>
      </Card>

      {/* LAWYER-CITIZEN DIRECT COMMENTS */}
      <Card className="flex flex-col justify-between">
        <div>
          <CardHeader bordered className="pb-4 mb-4">
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Matter Discussion Thread</span>
            </CardTitle>
            <CardDescription>
              Direct communication between you and your appointed legal counsel.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            <div
              aria-live="polite"
              className="h-64 overflow-y-auto space-y-3 p-3.5 rounded-xl bg-muted/25 border border-border"
            >
              {commentsLoading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} variant="card" className="h-14 w-full" />
                  ))}
                </div>
              ) : !comments || comments.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center text-xs text-muted-foreground space-y-1">
                  <span className="font-semibold text-foreground">No comments posted yet.</span>
                  <span>Share notes, clarify facts, or attach replies below.</span>
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-card border border-border space-y-1.5 text-xs shadow-2xs">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <User className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                        <span className="font-bold text-foreground truncate">{c.author?.fullName}</span>
                        {c.author?.role && (
                          <Badge
                            variant={c.author.role === "LAWYER" ? "success" : "secondary"}
                            size="sm"
                          >
                            {c.author.role}
                          </Badge>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
                        {formatDateTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-foreground/90 whitespace-pre-wrap leading-relaxed">{c.content}</p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newComment.trim()) postCommentMutation.mutate();
              }}
              className="flex items-center gap-2 pt-1"
            >
              <Input
                placeholder="Write a message to your advocate..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                disabled={postCommentMutation.isPending}
              />
              <Button
                type="submit"
                size="default"
                variant="default"
                leftIcon={<Send className="w-3.5 h-3.5" />}
                disabled={!newComment.trim() || postCommentMutation.isPending}
                isLoading={postCommentMutation.isPending}
                className="shrink-0"
              >
                Send
              </Button>
            </form>
          </CardContent>
        </div>
      </Card>

      {/* Add Action Item Modal */}
      <Dialog open={showActionModal} onOpenChange={setShowActionModal}>
        <DialogContent onClose={() => setShowActionModal(false)}>
          <DialogHeader>
            <DialogTitle>Add Strategic Action Item</DialogTitle>
            <DialogDescription>
              Assign a task, evidence retrieval deadline, or filing milestone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Input
              label="Task Title"
              required
              placeholder="e.g. Procure certified copy of bank ledger statement"
              value={actionTitle}
              onChange={(e) => setActionTitle(e.target.value)}
            />

            <Input
              label="Target Deadline"
              type="date"
              value={actionDueDate}
              onChange={(e) => setActionDueDate(e.target.value)}
            />

            <Textarea
              label="Notes / Instructions"
              placeholder="Any specific branch address or details required..."
              rows={3}
              value={actionDesc}
              onChange={(e) => setActionDesc(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowActionModal(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={!actionTitle.trim()}
              onClick={() => createActionMutation.mutate()}
              isLoading={createActionMutation.isPending}
            >
              Create Action Item
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
