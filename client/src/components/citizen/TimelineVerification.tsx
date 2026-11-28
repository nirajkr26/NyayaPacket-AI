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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../ui/Dialog";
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
      <div className="p-5 rounded-2xl border border-border bg-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-foreground">Chronological Timeline & Provenance</h3>
              {isFormallyVerified ? (
                <Badge variant="success" className="text-[10px]">
                  <ShieldCheck className="w-3 h-3 mr-1" /> Formally Certified (v{verifications[0].snapshotVersion})
                </Badge>
              ) : (
                <Badge variant="warning" className="text-[10px]">
                  Verification Pending
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Verify, edit, or add dated factual events linked to your evidence vault before sealing your court dossier.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => analyzeMutation.mutate()}
              isLoading={analyzeMutation.isPending}
              className="text-xs gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" /> AI Synthesize
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="text-xs gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add Event
            </Button>

            <Button
              variant="default"
              size="sm"
              onClick={() => setShowVerifyModal(true)}
              disabled={stats.total === 0}
              className="text-xs gap-1.5 font-bold shadow-sm"
            >
              <FileCheck className="w-3.5 h-3.5" /> Certify Case Facts
            </Button>
          </div>
        </div>

        {/* Verification Progress & Filter Strip */}
        {stats.total > 0 && (
          <div className="pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.round((stats.verified / stats.total) * 100)}%` }}
                />
              </div>
              <span className="text-xs font-semibold text-foreground shrink-0">
                {stats.verified}/{stats.total} verified
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["ALL", "UNVERIFIED", "CITIZEN_CONFIRMED", "DISPUTED"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors",
                    statusFilter === st
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {st === "ALL"
                    ? "All"
                    : st === "UNVERIFIED"
                    ? `Unverified (${stats.unverifiedIds.length})`
                    : st === "CITIZEN_CONFIRMED"
                    ? "Confirmed"
                    : `Disputed (${stats.disputed})`}
                </button>
              ))}

              {stats.unverifiedIds.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-[11px] gap-1 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  onClick={() => confirmAllMutation.mutate(stats.unverifiedIds)}
                  isLoading={confirmAllMutation.isPending}
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Confirm All ({stats.unverifiedIds.length})
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Timeline Stream */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-muted/40 border border-border animate-pulse" />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <Card className="p-10 text-center border-dashed border-border space-y-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <Calendar className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-foreground">
              {stats.total > 0 ? "No Events Match Filter" : "No Timeline Events Synthesized Yet"}
            </h4>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {stats.total > 0
                ? "Switch filter back to All to inspect all chronological events."
                : 'Click "AI Synthesize" to extract dated facts from your statements and evidence, or add an event manually.'}
            </p>
          </div>
          {stats.total === 0 && (
            <Button
              variant="default"
              size="sm"
              onClick={() => analyzeMutation.mutate()}
              isLoading={analyzeMutation.isPending}
              className="gap-2"
            >
              <Sparkles className="w-4 h-4" /> Synthesize Timeline via AI
            </Button>
          )}
        </Card>
      ) : (
        <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-border">
          {filteredEvents.map((event, idx) => (
            <div key={event.id} className="relative group">
              <div className="absolute -left-6 top-2 w-5 h-5 rounded-full bg-background border-2 border-primary flex items-center justify-center text-[10px] font-bold text-primary">
                {idx + 1}
              </div>

              <Card className="border-border bg-card hover:border-primary/40 transition-all">
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-foreground">{event.title}</span>
                      {getStatusBadge(event.verificationStatus)}
                    </div>
                    <div className="flex items-center gap-2">
                      {event.eventDate && (
                        <span className="text-xs font-semibold text-primary flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {formatDate(event.eventDate)}
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => openEditModal(event)}
                        title="Edit event date or wording"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteEventMutation.mutate(event.id)}
                        disabled={deleteEventMutation.isPending}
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
                    <div className="pt-2 border-t border-border/50 flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-muted-foreground font-semibold">Sources:</span>
                      {event.sources.map((src) => (
                        <Badge key={src.id} variant="outline" className="text-[10px] gap-1 font-mono">
                          {src.evidence ? `Doc: ${src.evidence.originalName}` : "Intake Statement"}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-border/50 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground">Verify factual accuracy:</span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant={event.verificationStatus === "CITIZEN_CONFIRMED" ? "default" : "outline"}
                        size="sm"
                        className="h-7 text-[10px] px-2.5"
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
                        size="sm"
                        className="h-7 text-[10px] px-2.5"
                        onClick={() => openEditModal(event)}
                      >
                        Edit & Correct
                      </Button>
                      <Button
                        variant={event.verificationStatus === "DISPUTED" ? "destructive" : "outline"}
                        size="sm"
                        className="h-7 text-[10px] px-2.5 text-destructive hover:bg-destructive/10"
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
        <DialogContent className="max-w-lg" onClose={() => setShowAddModal(false)}>
          <DialogHeader>
            <DialogTitle>Add Chronological Fact</DialogTitle>
            <DialogDescription className="text-xs">
              Record a dated event, legal notice, or payment and link supporting evidence files.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Event Title *</label>
              <Input
                placeholder="e.g. Sent Legal Demand Notice via Registered Post"
                value={newEventTitle}
                onChange={(e) => setNewEventTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Event Date</label>
              <Input type="date" value={newEventDate} onChange={(e) => setNewEventDate(e.target.value)} />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Factual Details</label>
              <Textarea
                placeholder="State what occurred, who was involved, and any reference numbers..."
                rows={3}
                value={newEventDesc}
                onChange={(e) => setNewEventDesc(e.target.value)}
              />
            </div>

            {evidenceItems && evidenceItems.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Link Supporting Evidence (Optional)</label>
                <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded-lg border border-border bg-muted/20">
                  {evidenceItems.map((ev) => (
                    <label key={ev.id} className="flex items-center gap-2 text-xs cursor-pointer py-0.5">
                      <input
                        type="checkbox"
                        checked={selectedSourceIds.includes(ev.id)}
                        onChange={() => toggleSourceSelection(ev.id)}
                        className="rounded border-border"
                      />
                      <span className="truncate">{ev.originalName}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit & Correct Timeline Event Modal */}
      <Dialog open={!!editingEvent} onOpenChange={(o) => !o && setEditingEvent(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit & Correct Timeline Event</DialogTitle>
            <DialogDescription className="text-xs">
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
            className="space-y-4 pt-2"
          >
            <div className="space-y-1">
              <label className="text-xs font-semibold">Event Title *</label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Event Date</label>
              <Input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Factual Details</label>
              <Textarea rows={3} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingEvent(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateEventMutation.isPending}>
                Save Correction
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Formal Certification Snapshot Modal */}
      <Dialog open={showVerifyModal} onOpenChange={setShowVerifyModal}>
        <DialogContent onClose={() => setShowVerifyModal(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Certify & Seal Case Verification
            </DialogTitle>
            <DialogDescription>
              Formally sign off on the factual accuracy of this case file prior to sharing with Bar Council advocates.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-2">
            <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-xs text-foreground space-y-2">
              <p className="font-semibold">Statutory Verification Declaration:</p>
              <p className="text-muted-foreground leading-relaxed italic">
                "I hereby declare that the timeline events, monetary claims, and uploaded evidence in this matter are true and correct to the best of my personal knowledge and belief."
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Verification Endorsement Note (Optional)
              </label>
              <Input
                placeholder="e.g. Certified ready for advocate consultation and legal notice drafting"
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setShowVerifyModal(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => verifyCaseMutation.mutate()}
              isLoading={verifyCaseMutation.isPending}
              className="font-bold gap-1.5 shadow-sm"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Seal & Sign Off
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
