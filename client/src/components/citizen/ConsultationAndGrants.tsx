import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ShieldAlert,
  KeyRound,
  Calendar,
  Video,
  MapPin,
  CheckCircle2,
  Clock,
  XCircle,
  Plus,
  Trash2,
  Pencil,
  UserCheck,
  Shield,
  ExternalLink,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Input } from "../ui/Input";
import { Textarea } from "../ui/Textarea";
import { Skeleton } from "../ui/Skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../ui/Dialog";
import { formatDate, formatDateTime, getMinDateTimeLocal } from "../../lib/utils";

interface AccessGrant {
  id: string;
  caseId: string;
  lawyerProfileId: string;
  canViewSummary: boolean;
  canViewEvidence: boolean;
  canDownload: boolean;
  grantedAt: string;
  expiresAt: string;
  revokedAt?: string | null;
  lawyer: {
    id: string;
    barCouncilNumber: string;
    stateBarCouncil: string;
    user: {
      id: string;
      fullName: string;
      email: string;
    };
  };
}

interface ConsultationRequest {
  id: string;
  citizenId: string;
  lawyerProfileId: string;
  caseId?: string | null;
  mode: "ONLINE" | "IN_PERSON";
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "RESCHEDULE_REQUESTED" | "COMPLETED";
  citizenMessage?: string | null;
  lawyerResponse?: string | null;
  scheduledAt?: string | null;
  meetingLink?: string | null;
  location?: string | null;
  createdAt: string;
  lawyer: {
    id: string;
    barCouncilNumber: string;
    user: {
      fullName: string;
    };
  };
}

export function ConsultationAndGrants({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();

  const [showGrantModal, setShowGrantModal] = useState(false);
  const [showConsultModal, setShowConsultModal] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Grant Form State
  const [grantLawyerId, setGrantLawyerId] = useState("");
  const [canViewSummary, setCanViewSummary] = useState(true);
  const [canViewEvidence, setCanViewEvidence] = useState(true);
  const [canDownload, setCanDownload] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState(30);

  // Edit Grant Modal State
  const [editingGrant, setEditingGrant] = useState<AccessGrant | null>(null);
  const [editViewSummary, setEditViewSummary] = useState(true);
  const [editViewEvidence, setEditViewEvidence] = useState(true);
  const [editDownload, setEditDownload] = useState(false);
  const [editExpiresDays, setEditExpiresDays] = useState(30);

  // Consultation Form State
  const [consultLawyerId, setConsultLawyerId] = useState("");
  const [consultMode, setConsultMode] = useState<"ONLINE" | "IN_PERSON">("ONLINE");
  const [consultPreferredAt, setConsultPreferredAt] = useState("");
  const [consultMessage, setConsultMessage] = useState("");

  // Fetch approved lawyers list for dropdown
  const { data: approvedLawyers } = useQuery<any[]>({
    queryKey: ["approved-lawyers-dropdown"],
    queryFn: async () => {
      const res = await api.get<any[]>("/lawyers?limit=30");
      return res.data || [];
    },
  });

  // Fetch active access grants for this case
  const { data: grants, isLoading: grantsLoading, refetch: refetchGrants } = useQuery<AccessGrant[]>({
    queryKey: ["case-grants", caseId],
    queryFn: async () => {
      const res = await api.get<AccessGrant[]>(`/cases/${caseId}/grants`);
      return res.data || [];
    },
  });

  // Fetch consultations for this case
  const { data: consultations, isLoading: consultsLoading, refetch: refetchConsults } = useQuery<
    ConsultationRequest[]
  >({
    queryKey: ["case-consultations", caseId],
    queryFn: async () => {
      const res = await api.get<ConsultationRequest[]>("/consultations/my");
      const all = res.data || [];
      return all.filter((c) => c.caseId === caseId);
    },
  });

  // Create Grant Mutation
  const createGrantMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      const res = await api.post(`/cases/${caseId}/grants`, {
        lawyerProfileId: grantLawyerId,
        canViewSummary,
        canViewEvidence,
        canDownload,
        expiresInDays: Number(expiresInDays),
      });
      return res.data;
    },
    onSuccess: () => {
      setShowGrantModal(false);
      setGrantLawyerId("");
      refetchGrants();
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to issue access grant");
    },
  });

  // Update Grant Mutation
  const updateGrantMutation = useMutation({
    mutationFn: async () => {
      if (!editingGrant) return;
      setActionError(null);
      const res = await api.patch(`/cases/${caseId}/grants/${editingGrant.id}`, {
        canViewSummary: editViewSummary,
        canViewEvidence: editViewEvidence,
        canDownload: editDownload,
        expiresInDays: Number(editExpiresDays),
      });
      return res.data;
    },
    onSuccess: () => {
      setEditingGrant(null);
      refetchGrants();
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to update grant permissions");
    },
  });

  // Revoke Grant Mutation
  const revokeGrantMutation = useMutation({
    mutationFn: async (grantId: string) => {
      setActionError(null);
      const res = await api.delete(`/cases/${caseId}/grants/${grantId}`);
      return res.data;
    },
    onSuccess: () => {
      refetchGrants();
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to revoke access grant");
    },
  });

  // Request Consultation Mutation
  const requestConsultMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      if (consultPreferredAt && new Date(consultPreferredAt).getTime() <= Date.now()) {
        throw new Error("Consultation date and time must be in the future.");
      }
      const res = await api.post("/consultations", {
        lawyerProfileId: consultLawyerId,
        caseId,
        mode: consultMode,
        preferredAt: consultPreferredAt ? new Date(consultPreferredAt).toISOString() : undefined,
        citizenMessage: consultMessage.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      setShowConsultModal(false);
      setConsultLawyerId("");
      setConsultMessage("");
      refetchConsults();
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to request consultation");
    },
  });

  // Cancel Consultation Mutation
  const cancelConsultMutation = useMutation({
    mutationFn: async (consultationId: string) => {
      setActionError(null);
      const res = await api.patch(`/consultations/${consultationId}/cancel`);
      return res.data;
    },
    onSuccess: () => {
      refetchConsults();
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to cancel consultation");
    },
  });

  const selectClassName =
    "w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-xs shadow-2xs transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20";

  return (
    <div className="space-y-8">
      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* SECTION 1: SCOPED ACCESS GRANTS */}
      <Card>
        <CardHeader
          bordered
          className="pb-4 mb-4"
          action={
            <Button
              variant="default"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowGrantModal(true)}
            >
              Issue Scoped Grant
            </Button>
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-accent" aria-hidden="true" />
              <span>Scoped Case Access Grants</span>
            </CardTitle>
            <Badge variant="accent" size="sm" dot>
              Zero-Trust Enforcement
            </Badge>
          </div>
          <CardDescription>
            Authorize specific verified advocates to review your dossier. You can revoke access immediately at any second.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {grantsLoading ? (
            <Skeleton variant="card" className="h-20 w-full" />
          ) : !grants || grants.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-border rounded-xl bg-muted/25 text-xs text-muted-foreground">
              No access grants issued for this case. Your records are completely private to you.
            </div>
          ) : (
            <div className="space-y-2.5">
              {grants.map((grant) => {
                const isRevoked = !!grant.revokedAt;
                const isExpired = new Date(grant.expiresAt) < new Date();
                const isActive = !isRevoked && !isExpired;

                return (
                  <div
                    key={grant.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isActive ? "bg-card border-border shadow-2xs" : "bg-muted/25 border-border/50 opacity-65"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-heading font-bold text-xs text-foreground">
                          {grant.lawyer?.user?.fullName || "Advocate"}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          ({grant.lawyer?.barCouncilNumber})
                        </span>
                        {isActive ? (
                          <Badge variant="success" size="sm" dot>
                            Active Grant
                          </Badge>
                        ) : isRevoked ? (
                          <Badge variant="destructive" size="sm">
                            Revoked
                          </Badge>
                        ) : (
                          <Badge variant="secondary" size="sm">
                            Expired
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                        <span>Scopes:</span>
                        {grant.canViewSummary && (
                          <Badge variant="outline" size="sm">
                            Summary
                          </Badge>
                        )}
                        {grant.canViewEvidence && (
                          <Badge variant="outline" size="sm">
                            Evidence
                          </Badge>
                        )}
                        {grant.canDownload && (
                          <Badge variant="outline" size="sm">
                            Download PDF
                          </Badge>
                        )}
                        <span aria-hidden="true">•</span>
                        <span>Expires {formatDate(grant.expiresAt)}</span>
                      </div>
                    </div>

                    {isActive && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Pencil className="w-3.5 h-3.5" />}
                          onClick={() => {
                            const daysLeft = Math.max(
                              1,
                              Math.min(
                                90,
                                Math.ceil((new Date(grant.expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
                              )
                            );
                            setEditingGrant(grant);
                            setEditViewSummary(grant.canViewSummary);
                            setEditViewEvidence(grant.canViewEvidence);
                            setEditDownload(grant.canDownload);
                            setEditExpiresDays(daysLeft);
                          }}
                        >
                          Edit Permissions
                        </Button>
                        <Button
                          variant="destructive-outline"
                          size="sm"
                          leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                          onClick={() => revokeGrantMutation.mutate(grant.id)}
                          isLoading={revokeGrantMutation.isPending}
                        >
                          Revoke Access
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* SECTION 2: CONSULTATION SESSIONS */}
      <Card>
        <CardHeader
          bordered
          className="pb-4 mb-4"
          action={
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowConsultModal(true)}
            >
              Book Consultation
            </Button>
          }
        >
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Consultation Sessions</span>
          </CardTitle>
          <CardDescription>
            Request and track video calls or in-person advisory sessions with accredited legal practitioners.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {consultsLoading ? (
            <Skeleton variant="card" className="h-24 w-full" />
          ) : !consultations || consultations.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-border rounded-xl bg-muted/25 text-xs text-muted-foreground">
              No consultations scheduled for this matter. Click &ldquo;Book Consultation&rdquo; above to connect with an advocate.
            </div>
          ) : (
            <div className="space-y-3">
              {consultations.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-border bg-card space-y-3 shadow-2xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading font-bold text-xs text-foreground">
                        {c.lawyer?.user?.fullName || "Advocate"}
                      </span>
                      <Badge variant="secondary" size="sm">
                        {c.mode === "ONLINE" ? "Video Consultation" : "In-Person Meeting"}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2">
                      {c.status === "ACCEPTED" ? (
                        <Badge variant="success" size="sm" dot>
                          Accepted
                        </Badge>
                      ) : c.status === "DECLINED" ? (
                        <Badge variant="destructive" size="sm">
                          Declined
                        </Badge>
                      ) : c.status === "RESCHEDULE_REQUESTED" ? (
                        <Badge variant="warning" size="sm" dot>
                          Reschedule Proposed
                        </Badge>
                      ) : (c.status as string) === "CANCELLED" ? (
                        <Badge variant="neutral" size="sm">
                          Cancelled
                        </Badge>
                      ) : (
                        <Badge variant="accent" size="sm" dot>
                          Awaiting Advocate Response
                        </Badge>
                      )}

                      {(c.status === "PENDING" || c.status === "RESCHEDULE_REQUESTED") && (
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => cancelConsultMutation.mutate(c.id)}
                          isLoading={cancelConsultMutation.isPending}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>

                  {c.citizenMessage && (
                    <p className="text-xs text-muted-foreground bg-muted/35 p-2.5 rounded-lg italic leading-relaxed">
                      &ldquo;{c.citizenMessage}&rdquo;
                    </p>
                  )}

                  {c.lawyerResponse && (
                    <div className="text-xs text-foreground border border-border border-l-2 border-l-accent bg-muted/30 p-2.5 rounded-lg">
                      <span className="font-semibold">Advocate Note: </span>
                      {c.lawyerResponse}
                    </div>
                  )}

                  {c.status === "ACCEPTED" && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/8 border border-emerald-500/25 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-bold text-foreground flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          Session Confirmed
                        </span>
                        <Button
                          variant="outline"
                          size="xs"
                          leftIcon={<KeyRound className="w-3 h-3" />}
                          onClick={() => {
                            setGrantLawyerId(c.lawyerProfileId);
                            setShowGrantModal(true);
                          }}
                        >
                          Grant Case Access
                        </Button>
                      </div>
                      {c.scheduledAt && (
                        <p className="text-muted-foreground tabular-nums">
                          Scheduled Time: <strong className="text-foreground">{formatDateTime(c.scheduledAt)}</strong>
                        </p>
                      )}
                      {c.meetingLink && (
                        <div className="pt-0.5">
                          <a
                            href={c.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-bold text-accent hover:underline text-xs"
                          >
                            <Video className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Join Secure Video Meeting Room</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                      {c.location && (
                        <p className="text-muted-foreground flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" aria-hidden="true" /> {c.location}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Grant Creation Modal */}
      <Dialog open={showGrantModal} onOpenChange={setShowGrantModal}>
        <DialogContent onClose={() => setShowGrantModal(false)}>
          <DialogHeader>
            <DialogTitle>Issue Scoped Case Access Grant</DialogTitle>
            <DialogDescription>
              Grant a verified advocate temporary authorization to inspect your case file and evidence.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                Select Verified Advocate <span className="text-destructive">*</span>
              </label>
              <select
                aria-label="Select Verified Advocate"
                className={selectClassName}
                value={grantLawyerId}
                onChange={(e) => setGrantLawyerId(e.target.value)}
              >
                <option value="">-- Choose Advocate --</option>
                {(approvedLawyers || []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.user?.fullName} ({l.barCouncilNumber} • {l.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 p-3.5 rounded-xl bg-muted/40 border border-border">
              <span className="text-xs font-bold text-foreground block">Granular Permission Scopes:</span>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={canViewSummary}
                  onChange={(e) => setCanViewSummary(e.target.checked)}
                  className="rounded border-input accent-accent"
                />
                <span>Allow Viewing Case Overview &amp; AI Synthesized Claims</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={canViewEvidence}
                  onChange={(e) => setCanViewEvidence(e.target.checked)}
                  className="rounded border-input accent-accent"
                />
                <span>Allow Viewing Extracted Evidence &amp; OCR Documents</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={canDownload}
                  onChange={(e) => setCanDownload(e.target.checked)}
                  className="rounded border-input accent-accent"
                />
                <span>Allow Downloading Court PDF Dossier</span>
              </label>
            </div>

            <Input
              label="Access Validity (Days)"
              type="number"
              min="1"
              max="90"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(parseInt(e.target.value, 10))}
            />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowGrantModal(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={!grantLawyerId}
              onClick={() => createGrantMutation.mutate()}
              isLoading={createGrantMutation.isPending}
            >
              Sign &amp; Issue Grant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Grant Permissions Modal */}
      <Dialog open={!!editingGrant} onOpenChange={(o) => !o && setEditingGrant(null)}>
        <DialogContent onClose={() => setEditingGrant(null)}>
          <DialogHeader>
            <DialogTitle>Modify Granular Access Permissions</DialogTitle>
            <DialogDescription>
              Update what {editingGrant?.lawyer?.user?.fullName || "this advocate"} can view or download, or adjust validity.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2 p-3.5 rounded-xl bg-muted/40 border border-border">
              <span className="text-xs font-bold text-foreground block">Granular Permission Scopes:</span>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={editViewSummary}
                  onChange={(e) => setEditViewSummary(e.target.checked)}
                  className="rounded border-input accent-accent"
                />
                <span>Allow Viewing Case Overview &amp; AI Synthesized Claims</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={editViewEvidence}
                  onChange={(e) => setEditViewEvidence(e.target.checked)}
                  className="rounded border-input accent-accent"
                />
                <span>Allow Viewing Extracted Evidence &amp; OCR Documents</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={editDownload}
                  onChange={(e) => setEditDownload(e.target.checked)}
                  className="rounded border-input accent-accent"
                />
                <span>Allow Downloading Court PDF Dossier</span>
              </label>
            </div>

            <Input
              label="Extend / Set Validity (Days from today)"
              type="number"
              min="1"
              max="90"
              value={editExpiresDays}
              onChange={(e) => setEditExpiresDays(parseInt(e.target.value, 10) || 1)}
            />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setEditingGrant(null)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => updateGrantMutation.mutate()}
              isLoading={updateGrantMutation.isPending}
            >
              Save Permissions
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Book Consultation Modal */}
      <Dialog open={showConsultModal} onOpenChange={setShowConsultModal}>
        <DialogContent onClose={() => setShowConsultModal(false)}>
          <DialogHeader>
            <DialogTitle>Book Advocate Consultation</DialogTitle>
            <DialogDescription>
              Schedule an advisory session with an approved legal practitioner.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                Select Advocate <span className="text-destructive">*</span>
              </label>
              <select
                aria-label="Select Advocate"
                className={selectClassName}
                value={consultLawyerId}
                onChange={(e) => setConsultLawyerId(e.target.value)}
              >
                <option value="">-- Choose Advocate --</option>
                {(approvedLawyers || []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.user?.fullName} ({l.barCouncilNumber} • {l.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-foreground">Consultation Mode</label>
                <select
                  aria-label="Consultation Mode"
                  className={selectClassName}
                  value={consultMode}
                  onChange={(e) => setConsultMode(e.target.value as "ONLINE" | "IN_PERSON")}
                >
                  <option value="ONLINE">Video Meeting</option>
                  <option value="IN_PERSON">In-Person Meeting</option>
                </select>
              </div>

              <Input
                label="Preferred Date & Time"
                type="datetime-local"
                min={getMinDateTimeLocal()}
                value={consultPreferredAt}
                onChange={(e) => setConsultPreferredAt(e.target.value)}
              />
            </div>

            <Textarea
              label="Intake Note / Message"
              placeholder="Briefly mention key questions or immediate relief you require (e.g. need urgent stay notice drafted)..."
              rows={3}
              value={consultMessage}
              onChange={(e) => setConsultMessage(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowConsultModal(false)}>
              Cancel
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={!consultLawyerId}
              onClick={() => requestConsultMutation.mutate()}
              isLoading={requestConsultMutation.isPending}
            >
              Submit Consultation Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
