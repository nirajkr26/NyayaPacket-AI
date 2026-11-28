import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileCheck,
  Plus,
  Clock,
  ShieldCheck,
  Lock,
  Pencil,
  Trash2,
  CheckCheck,
  AlertCircle,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Input } from "../ui/Input";
import { Textarea } from "../ui/Textarea";
import { Skeleton } from "../ui/Skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../ui/Dialog";
import { formatDate, cn } from "../../lib/utils";
import type { EvidenceItem } from "./EvidenceManager";

export interface TimelineSource {
  id: string;
  evidence?: {
    id: string;
    originalName: string;
    fileType: string;
  } | null;
  statement?: {
    id: string;
    type: string;
  } | null;
}

export interface TimelineEventItem {
  id: string;
  caseId: string;
  title: string;
  description?: string | null;
  eventDate?: string | null;
  verificationStatus:
    | "UNVERIFIED"
    | "CITIZEN_CONFIRMED"
    | "CITIZEN_CORRECTED"
    | "LAWYER_REVIEWED"
    | "DISPUTED";
  createdAt: string;
  sources?: TimelineSource[];
}

export function TimelineVerification({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [actionError, setActionError] = useState<string | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyNote, setVerifyNote] = useState("");

  // New Event Form
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventDate, setNewEventDate] = useState("");
  const [newEventDesc, setNewEventDesc] = useState("");
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);

  // Edit Event Form
  const [editingEvent, setEditingEvent] = useState<TimelineEventItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editDesc, setEditDesc] = useState("");

  // Fetch timeline events
  const { data: events, isLoading, refetch } = useQuery<TimelineEventItem[]>({
    queryKey: ["case-timeline", caseId],
    queryFn: async () => {
      const res = await api.get<TimelineEventItem[]>(`/cases/${caseId}/timeline`);
      return res.data || [];
    },
  });

  // Fetch evidence items for source linking
  const { data: evidenceItems } = useQuery<EvidenceItem[]>({
    queryKey: ["case-evidence", caseId],
    queryFn: async () => {
      const res = await api.get<EvidenceItem[]>(`/cases/${caseId}/evidence`);
      return res.data || [];
    },
  });

  // Fetch verification snapshots
  const { data: verifications } = useQuery<any[]>({
    queryKey: ["case-verifications", caseId],
    queryFn: async () => {
      const res = await api.get<any[]>(`/cases/${caseId}/timeline/verifications`);
      return res.data || [];
    },
  });

  // AI Synthesis Mutation
  const analyzeMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      const res = await api.post(`/cases/${caseId}/ai/analyze`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
      queryClient.invalidateQueries({ queryKey: ["ai-runs", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
      refetch();
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to synthesize timeline. Ensure you have a statement or processed evidence.");
    },
  });

  // Update Status / Edit Event Mutation
  const updateEventMutation = useMutation({
    mutationFn: async ({
      eventId,
      payload,
    }: {
      eventId: string;
      payload: {
        title?: string;
        description?: string;
        eventDate?: string;
        verificationStatus?: "CITIZEN_CONFIRMED" | "CITIZEN_CORRECTED" | "DISPUTED";
      };
    }) => {
      setActionError(null);
      const res = await api.patch(`/cases/${caseId}/timeline/${eventId}`, payload);
      return res.data;
    },
    onSuccess: () => {
      setEditingEvent(null);
      queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to update timeline event");
    },
  });

  // Bulk Confirm All Unverified
  const confirmAllMutation = useMutation({
    mutationFn: async (unverifiedIds: string[]) => {
      setActionError(null);
      await Promise.all(
        unverifiedIds.map((id) =>
          api.patch(`/cases/${caseId}/timeline/${id}`, {
            verificationStatus: "CITIZEN_CONFIRMED",
          })
        )
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to confirm all timeline events");
    },
  });

  // Delete Event Mutation
  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: string) => {
      setActionError(null);
      await api.delete(`/cases/${caseId}/timeline/${eventId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to delete timeline event");
    },
  });

  // Create Manual Event Mutation
  const createEventMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      const res = await api.post(`/cases/${caseId}/timeline`, {
        title: newEventTitle.trim(),
        eventDate: newEventDate || undefined,
        description: newEventDesc.trim() || undefined,
        sourceIds: selectedSourceIds.length > 0 ? selectedSourceIds : undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      setShowAddModal(false);
      setNewEventTitle("");
      setNewEventDate("");
      setNewEventDesc("");
      setSelectedSourceIds([]);
      queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to create timeline event");
    },
  });

  // Formal Case Verification Mutation
  const verifyCaseMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      const res = await api.post(`/cases/${caseId}/timeline/verify`, {
        verificationNote: verifyNote.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      setShowVerifyModal(false);
      setVerifyNote("");
      queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-verifications", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to certify case facts");
    },
  });

  const openEditModal = (ev: TimelineEventItem) => {
    setEditingEvent(ev);
    setEditTitle(ev.title);
    setEditDate(ev.eventDate ? ev.eventDate.slice(0, 10) : "");
    setEditDesc(ev.description || "");
  };

  const toggleSourceSelection = (id: string) => {
    setSelectedSourceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const stats = useMemo(() => {
    const all = events || [];
    const verified = all.filter(
      (e) =>
        e.verificationStatus === "CITIZEN_CONFIRMED" ||
        e.verificationStatus === "CITIZEN_CORRECTED" ||
        e.verificationStatus === "LAWYER_REVIEWED"
    ).length;
    const unverifiedIds = all.filter((e) => e.verificationStatus === "UNVERIFIED").map((e) => e.id);
    const disputed = all.filter((e) => e.verificationStatus === "DISPUTED").length;
    return { total: all.length, verified, unverifiedIds, disputed };
  }, [events]);

  const filteredEvents = useMemo(() => {
    if (!events) return [];
    if (statusFilter === "ALL") return events;
    return events.filter((e) => e.verificationStatus === statusFilter);
  }, [events, statusFilter]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "CITIZEN_CONFIRMED":
        return (
          <Badge variant="success" className="text-[10px]">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Confirmed
          </Badge>
        );
      case "CITIZEN_CORRECTED":
        return (
          <Badge variant="accent" className="text-[10px]">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Corrected
          </Badge>
        );
      case "DISPUTED":
        return (
          <Badge variant="destructive" className="text-[10px]">
            <AlertTriangle className="w-3 h-3 mr-1" /> Disputed
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="text-[10px]">
            <Clock className="w-3 h-3 mr-1" /> Unverified
          </Badge>
        );
    }
  };

  const isFormallyVerified = verifications && verifications.length > 0;

  return (
    <div className="space-y-5">
      {/* Top Controls Banner */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading text-base font-bold text-foreground">
                  Chronological Timeline &amp; Provenance
                </h3>
                {isFormallyVerified ? (
                  <Badge variant="success" size="sm" dot>
                    Formally Certified (v{verifications[0].snapshotVersion})
                  </Badge>
                ) : (
                  <Badge variant="warning" size="sm" dot>
                    Verification Pending
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Verify, edit, or add dated factual events linked to your evidence vault before sealing your court dossier.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Sparkles className="w-3.5 h-3.5 text-accent" />}
                onClick={() => analyzeMutation.mutate()}
                isLoading={analyzeMutation.isPending}
              >
                AI Synthesize
              </Button>

              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowAddModal(true)}
              >
                Add Event
              </Button>

              <Button
                variant="default"
                size="sm"
                leftIcon={<FileCheck className="w-3.5 h-3.5" />}
                onClick={() => setShowVerifyModal(true)}
                disabled={stats.total === 0}
              >
                Certify Case Facts
              </Button>
            </div>
          </div>

          {/* Verification Progress & Filter Strip */}
          {stats.total > 0 && (
            <div className="pt-3.5 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1 max-w-md">
                <div
                  role="progressbar"
                  aria-valuenow={stats.verified}
                  aria-valuemin={0}
                  aria-valuemax={stats.total}
                  aria-label="Timeline verification progress"
                  className="flex-1 h-2 rounded-full bg-muted overflow-hidden"
                >
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                    style={{ width: `${Math.round((stats.verified / stats.total) * 100)}%` }}
                  />
                </div>
                <span className="text-xs font-semibold text-foreground shrink-0 tabular-nums">
                  {stats.verified}/{stats.total} verified
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter timeline events">
                {(["ALL", "UNVERIFIED", "CITIZEN_CONFIRMED", "DISPUTED"] as const).map((st) => (
                  <Button
                    key={st}
                    type="button"
                    size="xs"
                    variant={statusFilter === st ? "default" : "outline"}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st === "ALL"
                      ? "All"
                      : st === "UNVERIFIED"
                      ? `Unverified (${stats.unverifiedIds.length})`
                      : st === "CITIZEN_CONFIRMED"
                      ? "Confirmed"
                      : `Disputed (${stats.disputed})`}
                  </Button>
                ))}

                {stats.unverifiedIds.length > 0 && (
                  <Button
                    variant="outline"
                    size="xs"
                    className="text-emerald-600 dark:text-emerald-400 border-emerald-500/35 hover:bg-emerald-500/10"
                    leftIcon={<CheckCheck className="w-3.5 h-3.5" />}
                    onClick={() => confirmAllMutation.mutate(stats.unverifiedIds)}
                    isLoading={confirmAllMutation.isPending}
                  >
                    Confirm All ({stats.unverifiedIds.length})
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Timeline Stream */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} variant="card" className="h-24 w-full" />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <Card variant="muted" className="p-10 text-center border-dashed space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent flex items-center justify-center mx-auto">
            <Calendar className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h4 className="font-heading text-sm font-bold text-foreground">
              {stats.total > 0 ? "No Events Match Filter" : "No Timeline Events Synthesized Yet"}
            </h4>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
              {stats.total > 0
                ? "Switch filter back to All to inspect all chronological events."
                : 'Click "AI Synthesize" to extract dated facts from your statements and evidence, or add an event manually.'}
            </p>
          </div>
          {stats.total === 0 && (
            <Button
              variant="default"
              size="sm"
              leftIcon={<Sparkles className="w-4 h-4" />}
              onClick={() => analyzeMutation.mutate()}
              isLoading={analyzeMutation.isPending}
            >
              Synthesize Timeline via AI
            </Button>
          )}
        </Card>
      ) : (
        <div className="relative pl-7 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-border">
          {filteredEvents.map((event, idx) => (
            <div key={event.id} className="relative group">
              <div className="absolute -left-7 top-3 w-5 h-5 rounded-full bg-card border-2 border-accent flex items-center justify-center text-[10px] font-bold text-foreground tabular-nums shadow-2xs">
                {idx + 1}
              </div>

              <Card className="hover:border-foreground/20">
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-heading font-bold text-sm text-foreground">{event.title}</span>
                      {getStatusBadge(event.verificationStatus)}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {event.eventDate && (
                        <span className="text-xs font-semibold text-accent flex items-center gap-1 mr-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {formatDate(event.eventDate)}
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEditModal(event)}
                        aria-label="Edit event date or wording"
                        title="Edit event date or wording"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => deleteEventMutation.mutate(event.id)}
                        disabled={deleteEventMutation.isPending}
                        aria-label="Delete event"
                        title="Delete event"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {event.description && (
                    <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                      {event.description}
                    </p>
                  )}

                  {event.sources && event.sources.length > 0 && (
                    <div className="pt-2.5 border-t border-border/60 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-muted-foreground font-semibold">Sources:</span>
                      {event.sources.map((src) => (
                        <Badge key={src.id} variant="outline" size="sm" className="font-mono">
                          {src.evidence ? `Doc: ${src.evidence.originalName}` : "Intake Statement"}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-border/60 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-muted-foreground">Verify factual accuracy:</span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant={event.verificationStatus === "CITIZEN_CONFIRMED" ? "default" : "outline"}
                        size="xs"
                        onClick={() =>
                          updateEventMutation.mutate({
                            eventId: event.id,
                            payload: { verificationStatus: "CITIZEN_CONFIRMED" },
                          })
                        }
                      >
                        ✓ Confirm
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => openEditModal(event)}
                      >
                        Edit &amp; Correct
                      </Button>
                      <Button
                        variant={event.verificationStatus === "DISPUTED" ? "destructive" : "destructive-outline"}
                        size="xs"
                        onClick={() =>
                          updateEventMutation.mutate({
                            eventId: event.id,
                            payload: { verificationStatus: "DISPUTED" },
                          })
                        }
                      >
                        Dispute
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}

      {/* Add Manual Event Modal (with Evidence Source Linking) */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent onClose={() => setShowAddModal(false)}>
          <DialogHeader>
            <DialogTitle>Add Chronological Fact</DialogTitle>
            <DialogDescription>
              Record a dated event, legal notice, or payment and link supporting evidence files.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Input
              label="Event Title"
              required
              placeholder="e.g. Sent Legal Demand Notice via Registered Post"
              value={newEventTitle}
              onChange={(e) => setNewEventTitle(e.target.value)}
            />

            <Input
              label="Event Date"
              type="date"
              value={newEventDate}
              onChange={(e) => setNewEventDate(e.target.value)}
            />

            <Textarea
              label="Factual Details"
              placeholder="State what occurred, who was involved, and any reference numbers..."
              rows={3}
              value={newEventDesc}
              onChange={(e) => setNewEventDesc(e.target.value)}
            />

            {evidenceItems && evidenceItems.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground block">
                  Link Supporting Evidence (Optional)
                </label>
                <div className="max-h-32 overflow-y-auto space-y-1 p-2.5 rounded-lg border border-border bg-muted/25">
                  {evidenceItems.map((ev) => (
                    <label key={ev.id} className="flex items-center gap-2 text-xs cursor-pointer py-0.5 hover:text-foreground">
                      <input
                        type="checkbox"
                        checked={selectedSourceIds.includes(ev.id)}
                        onChange={() => toggleSourceSelection(ev.id)}
                        className="rounded border-border accent-accent"
                      />
                      <span className="truncate">{ev.originalName}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={newEventTitle.trim().length < 2}
              onClick={() => createEventMutation.mutate()}
              isLoading={createEventMutation.isPending}
            >
              Add Timeline Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit & Correct Timeline Event Modal */}
      <Dialog open={!!editingEvent} onOpenChange={(o) => !o && setEditingEvent(null)}>
        <DialogContent onClose={() => setEditingEvent(null)}>
          <DialogHeader>
            <DialogTitle>Edit &amp; Correct Timeline Event</DialogTitle>
            <DialogDescription>
              Correcting an AI-extracted event marks it as Citizen Corrected for advocate review.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingEvent || editTitle.trim().length < 2) return;
              updateEventMutation.mutate({
                eventId: editingEvent.id,
                payload: {
                  title: editTitle.trim(),
                  eventDate: editDate || undefined,
                  description: editDesc.trim(),
                  verificationStatus: "CITIZEN_CORRECTED",
                },
              });
            }}
            className="space-y-4"
          >
            <Input
              label="Event Title"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
            <Input
              label="Event Date"
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
            />
            <Textarea
              label="Factual Details"
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingEvent(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateEventMutation.isPending}>
                Save Correction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Formal Certification Snapshot Modal */}
      <Dialog open={showVerifyModal} onOpenChange={setShowVerifyModal}>
        <DialogContent onClose={() => setShowVerifyModal(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Certify &amp; Seal Case Verification
            </DialogTitle>
            <DialogDescription>
              Formally sign off on the factual accuracy of this case file prior to sharing with Bar Council advocates.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="p-3.5 rounded-xl border border-border border-l-4 border-l-accent bg-muted/35 text-xs text-foreground space-y-1.5">
              <p className="font-semibold">Statutory Verification Declaration:</p>
              <p className="text-muted-foreground leading-relaxed italic">
                &ldquo;I hereby declare that the timeline events, monetary claims, and uploaded evidence in this matter are true and correct to the best of my personal knowledge and belief.&rdquo;
              </p>
            </div>

            <Input
              label="Verification Endorsement Note (Optional)"
              placeholder="e.g. Certified ready for advocate consultation and legal notice drafting"
              value={verifyNote}
              onChange={(e) => setVerifyNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowVerifyModal(false)}>
              Cancel
            </Button>
            <Button
              variant="emerald"
              size="sm"
              leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
              onClick={() => verifyCaseMutation.mutate()}
              isLoading={verifyCaseMutation.isPending}
            >
              Seal &amp; Sign Off
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
