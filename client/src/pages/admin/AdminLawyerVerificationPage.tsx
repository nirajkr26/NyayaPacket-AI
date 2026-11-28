import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Eye,
  Download,
  Search,
  Ban,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { api, axiosInstance } from "../../lib/apiClient";
import { Card, CardContent } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/Dialog";
import { cn } from "../../lib/utils";

interface LawyerRecord {
  id: string;
  userId: string;
  barCouncilNumber: string;
  stateBarCouncil: string;
  enrollmentYear: number;
  experienceYears: number;
  city: string;
  state: string;
  bio?: string | null;
  verificationStatus: "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";
  createdAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone?: string | null;
    createdAt: string;
  };
  verificationDocuments?: Array<{
    id: string;
    documentType: string;
    originalName: string;
    storageKey: string;
    status: string;
  }>;
}

export function AdminLawyerVerificationPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED" | "ALL">(
    "PENDING"
  );
  const [rejectingLawyer, setRejectingLawyer] = useState<LawyerRecord | null>(null);
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  // In-page Document Preview Modal State
  const [inspectingDoc, setInspectingDoc] = useState<{
    lawyerName: string;
    originalName: string;
    documentType: string;
    blobUrl: string;
    mimeType: string;
  } | null>(null);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);
  const [processingIds, setProcessingIds] = useState<string[]>([]);

  const { data: lawyers, isLoading, refetch } = useQuery<LawyerRecord[]>({
    queryKey: ["admin-lawyers", statusFilter],
    queryFn: async () => {
      const url = statusFilter === "ALL" ? "/admin/lawyers" : `/admin/lawyers?status=${statusFilter}`;
      const res = await api.get<LawyerRecord[]>(url);
      return res.data || [];
    },
  });

  const decisionMutation = useMutation({
    mutationFn: async ({
      lawyerId,
      status,
      notes,
    }: {
      lawyerId: string;
      status: "APPROVED" | "REJECTED" | "SUSPENDED";
      notes?: string;
    }) => {
      setActionError(null);
      setProcessingIds((prev) => (prev.includes(lawyerId) ? prev : [...prev, lawyerId]));
      const res = await api.patch(`/admin/lawyers/${lawyerId}/verification`, {
        status,
        notes,
      });
      return res.data;
    },
    onSuccess: (_data, variables) => {
      setProcessingIds((prev) => prev.filter((id) => id !== variables.lawyerId));
      setRejectingLawyer(null);
      setRejectionNotes("");
      refetch();
      queryClient.invalidateQueries({ queryKey: ["admin-metrics"] });
    },
    onError: (err: any, variables) => {
      setProcessingIds((prev) => prev.filter((id) => id !== variables.lawyerId));
      setActionError(err?.message || "Failed to update advocate verification status");
    },
  });

  const handleOpenDocument = async (
    lawyer: LawyerRecord,
    doc: { id: string; originalName: string; documentType: string }
  ) => {
    setActionError(null);
    setLoadingDocId(doc.id);
    try {
      const response = await axiosInstance.get(`/admin/lawyers/${lawyer.id}/documents/${doc.id}/file`, {
        responseType: "blob",
      });
      const mimeType = String(response.headers["content-type"] || "application/pdf");
      const blob = new Blob([response.data], { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);
      setInspectingDoc({
        lawyerName: lawyer.user.fullName,
        originalName: doc.originalName,
        documentType: doc.documentType,
        blobUrl,
        mimeType,
      });
    } catch (err: any) {
      setActionError(
        err?.message || "Unable to load document binary. The advocate may need to re-upload this certificate."
      );
    } finally {
      setLoadingDocId(null);
    }
  };

  const closeDocModal = () => {
    if (inspectingDoc?.blobUrl) {
      URL.revokeObjectURL(inspectingDoc.blobUrl);
    }
    setInspectingDoc(null);
  };

  const filteredLawyers = (lawyers || []).filter(
    (l) =>
      l.user.fullName.toLowerCase().includes(search.toLowerCase()) ||
      l.barCouncilNumber.toLowerCase().includes(search.toLowerCase()) ||
      l.stateBarCouncil.toLowerCase().includes(search.toLowerCase())
  );

  const getVerificationBadge = (status: LawyerRecord["verificationStatus"]) => {
    switch (status) {
      case "APPROVED":
        return (
          <Badge variant="success" className="text-xs font-bold">
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approved
          </Badge>
        );
      case "REJECTED":
        return (
          <Badge variant="destructive" className="text-xs font-bold">
            <XCircle className="w-3.5 h-3.5 mr-1" /> Rejected
          </Badge>
        );
      case "SUSPENDED":
        return (
          <Badge variant="destructive" className="text-xs font-bold">
            <Ban className="w-3.5 h-3.5 mr-1" /> Suspended
          </Badge>
        );
      default:
        return (
          <Badge variant="warning" className="text-xs font-bold">
            <Clock className="w-3.5 h-3.5 mr-1" /> Pending Review
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground">Advocate Bar Verification</h1>
          <p className="text-xs text-muted-foreground">
            Inspect submitted Bar Council enrollment certificates and manage advocate directory accreditation.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search name, Bar Roll #, Council..."
            className="pl-8 text-xs h-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(["PENDING", "APPROVED", "REJECTED", "SUSPENDED", "ALL"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
              statusFilter === st
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {st === "ALL" ? "All Advocates" : st}
          </button>
        ))}
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-muted/40 animate-pulse border border-border" />
          ))}
        </div>
      ) : filteredLawyers.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-border space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h3 className="text-sm font-bold text-foreground">No Advocates in {statusFilter} Queue</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Switch status tabs above to inspect approved, rejected, or suspended advocate records.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredLawyers.map((lawyer) => (
            <Card key={lawyer.id} className="border-border bg-card overflow-hidden">
              <CardContent className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 font-bold flex items-center justify-center text-base shrink-0">
                      {lawyer.user.fullName
                        .split(" ")
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)}
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-foreground">{lawyer.user.fullName}</h4>
                      <p className="text-xs text-muted-foreground">
                        {lawyer.user.email} {lawyer.user.phone ? `• ${lawyer.user.phone}` : ""}
                      </p>
                    </div>
                  </div>

                  {getVerificationBadge(lawyer.verificationStatus)}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-muted/30 border border-border text-xs">
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
                      Bar Council Roll #
                    </span>
                    <strong className="font-mono text-foreground">{lawyer.barCouncilNumber}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
                      State Bar Council
                    </span>
                    <span className="font-semibold text-foreground truncate block">{lawyer.stateBarCouncil}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold block">
                      Experience
                    </span>
                    <span className="text-foreground">
                      {lawyer.experienceYears} yrs (Enrolled {lawyer.enrollmentYear})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Location</span>
                    <span className="text-foreground">
                      {lawyer.city}, {lawyer.state}
                    </span>
                  </div>
                </div>

                {lawyer.bio && (
                  <p className="text-xs text-muted-foreground bg-muted/20 p-3 rounded-lg leading-relaxed">
                    {lawyer.bio}
                  </p>
                )}

                {/* Clickable verification documents */}
                {lawyer.verificationDocuments && lawyer.verificationDocuments.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase">
                      Submitted Certificates ({lawyer.verificationDocuments.length}) — Click to Inspect
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {lawyer.verificationDocuments.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          disabled={loadingDocId === doc.id}
                          onClick={() => handleOpenDocument(lawyer, doc)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-background hover:border-primary text-xs font-medium transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5 text-primary" />
                          <span>{doc.originalName}</span>
                          {loadingDocId === doc.id ? (
                            <RefreshCw className="w-3 h-3 animate-spin text-muted-foreground" />
                          ) : (
                            <Eye className="w-3 h-3 text-muted-foreground" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                  {lawyer.verificationStatus !== "REJECTED" && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs text-destructive hover:bg-destructive/10"
                      onClick={() => setRejectingLawyer(lawyer)}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" />{" "}
                      {lawyer.verificationStatus === "APPROVED" ? "Revoke / Reject" : "Reject Application"}
                    </Button>
                  )}

                  {lawyer.verificationStatus !== "APPROVED" && (
                    <Button
                      variant="default"
                      size="sm"
                      className="text-xs font-bold gap-1 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                      onClick={() => decisionMutation.mutate({ lawyerId: lawyer.id, status: "APPROVED" })}
                      isLoading={processingIds.includes(lawyer.id)}
                      disabled={processingIds.includes(lawyer.id)}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Certify Advocate
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Reject Modal */}
      <Dialog open={!!rejectingLawyer} onOpenChange={() => setRejectingLawyer(null)}>
        <DialogContent onClose={() => setRejectingLawyer(null)}>
          <DialogHeader>
            <DialogTitle>Reject Bar Council Accreditation</DialogTitle>
            <DialogDescription>
              Provide a clear reason for rejecting {rejectingLawyer?.user?.fullName}'s application. This reason will be sent directly to the advocate via notification so they can correct and resubmit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Rejection Reason (Sent to Advocate) *
              </label>
              <Textarea
                rows={3}
                placeholder="e.g. Bar Council Certificate of Practice is illegible or enrollment number does not match State Bar records..."
                value={rejectionNotes}
                onChange={(e) => setRejectionNotes(e.target.value)}
                required
              />
              <p className="text-[11px] text-muted-foreground">Minimum 5 characters required.</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setRejectingLawyer(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={rejectionNotes.trim().length < 5}
                isLoading={decisionMutation.isPending}
                onClick={() =>
                  rejectingLawyer &&
                  decisionMutation.mutate({
                    lawyerId: rejectingLawyer.id,
                    status: "REJECTED",
                    notes: rejectionNotes.trim(),
                  })
                }
              >
                Confirm Rejection & Notify
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* In-Page Document Preview Modal */}
      <Dialog open={!!inspectingDoc} onOpenChange={(o) => !o && closeDocModal()}>
        <DialogContent className="max-w-4xl" onClose={closeDocModal}>
          {inspectingDoc && (
            <div className="space-y-4 pt-2">
              <DialogHeader>
                <DialogTitle className="text-base">
                  {inspectingDoc.originalName} ({inspectingDoc.documentType})
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Submitted by Advocate {inspectingDoc.lawyerName}
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-xl border border-border bg-muted/20 h-[520px] flex items-center justify-center overflow-hidden p-2">
                {inspectingDoc.mimeType.startsWith("image/") ? (
                  <img
                    src={inspectingDoc.blobUrl}
                    alt={inspectingDoc.originalName}
                    className="max-h-full max-w-full object-contain rounded-lg"
                  />
                ) : (
                  <iframe
                    src={inspectingDoc.blobUrl}
                    title={inspectingDoc.originalName}
                    className="w-full h-full rounded-lg border-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <a href={inspectingDoc.blobUrl} download={inspectingDoc.originalName}>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                    <Download className="w-3.5 h-3.5" /> Download Certificate
                  </Button>
                </a>
                <Button variant="default" size="sm" onClick={closeDocModal}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
