import { useState, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  FileText,
  Lock,
  MessageSquare,
  CheckSquare,
  Send,
  ShieldCheck,
  Download,
  AlertTriangle,
  Scale,
  Layers,
  Eye,
  CheckCircle2,
  Circle,
  Plus,
  Paperclip,
  X,
} from "lucide-react";
import { api, axiosInstance } from "../../lib/apiClient";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../components/ui/Card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../components/ui/Tabs";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/Dialog";
import { Skeleton } from "../../components/ui/Skeleton";
import { formatDate, formatDateTime, formatBytes } from "../../lib/utils";

interface SharedWorkspaceData {
  case: {
    id: string;
    caseNumber: string;
    title: string;
    status: string;
    priority?: string;
    description?: string | null;
    incidentDate?: string | null;
    city?: string | null;
    state?: string | null;
    owner: {
      id: string;
      fullName: string;
      email: string;
      phone?: string | null;
    };
    category?: { name: string };
    parties?: Array<{ id: string; name: string; relationship?: string | null; organization?: string | null }>;
    statements?: Array<{ id: string; content: string; type: string; createdAt: string }>;
    aiRuns?: Array<{ id: string; normalizedOutput?: any; completedAt?: string | null }>;
    evidence?: Array<{
      id: string;
      originalName: string;
      fileType: string;
      fileSize: string;
      sha256: string;
      description?: string | null;
      processingStatus: string;
      extractedText?: string | null;
      uploadedAt: string;
    }>;
    packets?: Array<{ id: string; version: number; sha256: string; generatedAt: string }>;
    timelineEvents?: Array<{
      id: string;
      title: string;
      description?: string | null;
      eventDate?: string | null;
      verificationStatus: string;
    }>;
    actionItems?: Array<{
      id: string;
      title: string;
      description?: string | null;
      status: string;
      dueDate?: string | null;
      createdBy?: { id: string; fullName: string; role: string } | null;
    }>;
  };
  permissions: {
    canViewSummary: boolean;
    canViewEvidence: boolean;
    canDownload: boolean;
  };
}

export function SharedCaseWorkspacePage() {
  const { caseId } = useParams<{ caseId: string }>();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("brief");
  const [commentChannel, setCommentChannel] = useState<"SHARED_WITH_CITIZEN" | "PRIVATE_LAWYER_NOTE">(
    "SHARED_WITH_CITIZEN"
  );
  const [commentInput, setCommentInput] = useState("");
  const [commentFile, setCommentFile] = useState<File | null>(null);
  const commentFileRef = useRef<HTMLInputElement | null>(null);
  const [previewPacketUrl, setPreviewPacketUrl] = useState<string | null>(null);
  const [previewingVersion, setPreviewingVersion] = useState<number | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [newActionTitle, setNewActionTitle] = useState("");
  const [newActionDue, setNewActionDue] = useState("");
  const [inspectingEvidence, setInspectingEvidence] = useState<any | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery<SharedWorkspaceData>({
    queryKey: ["lawyer-shared-case", caseId],
    queryFn: async () => {
      const res = await api.get<SharedWorkspaceData>(`/lawyers/me/shared-cases/${caseId}`);
      return res.data!;
    },
    enabled: !!caseId,
  });

  const { data: comments, refetch: refetchComments } = useQuery<any[]>({
    queryKey: ["case-comments", caseId],
    queryFn: async () => {
      const res = await api.get<any[]>(`/cases/${caseId}/comments`);
      return res.data || [];
    },
    enabled: !!caseId,
  });

  const postCommentMutation = useMutation({
    mutationFn: async () => {
      setWorkspaceError(null);
      let attachmentMeta: Record<string, any> = {};
      if (commentFile) {
        const uploadRes = await axiosInstance.post(`/cases/${caseId}/comments/attachment`, commentFile, {
          headers: {
            "Content-Type": commentFile.type || "application/octet-stream",
            "x-file-name": encodeURIComponent(commentFile.name),
          },
        });
        attachmentMeta = uploadRes.data?.data || {};
      }
      const res = await api.post(`/cases/${caseId}/comments`, {
        content: commentInput.trim() || (commentFile ? `Shared file: ${commentFile.name}` : ""),
        visibility: commentChannel,
        ...attachmentMeta,
      });
      return res.data;
    },
    onSuccess: () => {
      setCommentInput("");
      setCommentFile(null);
      if (commentFileRef.current) commentFileRef.current.value = "";
      refetchComments();
    },
    onError: (err: any) => {
      setWorkspaceError(err?.message || "Failed to post note");
    },
  });

  const handleOpenAttachment = async (commentId: string, fileName: string) => {
    try {
      const res = await axiosInstance.get(`/cases/${caseId}/comments/${commentId}/attachment`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(url), 5000);
    } catch (err: any) {
      setWorkspaceError(err?.message || "Failed to download attachment.");
    }
  };

  const createActionMutation = useMutation({
    mutationFn: async () => {
      setWorkspaceError(null);
      const res = await api.post(`/cases/${caseId}/action-items`, {
        title: newActionTitle.trim(),
        dueDate: newActionDue || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      setNewActionTitle("");
      setNewActionDue("");
      refetch();
    },
    onError: (err: any) => {
      setWorkspaceError(err?.message || "Failed to create action item");
    },
  });

  const toggleActionMutation = useMutation({
    mutationFn: async ({ itemId, currentStatus }: { itemId: string; currentStatus: string }) => {
      const nextStatus = currentStatus === "COMPLETED" ? "TODO" : "COMPLETED";
      await api.patch(`/cases/${caseId}/action-items/${itemId}`, { status: nextStatus });
    },
    onSuccess: () => {
      refetch();
    },
  });

  const handleDownloadEvidence = async (evidenceId: string) => {
    setWorkspaceError(null);
    try {
      const res = await api.get<{ downloadUrl: string }>(`/cases/${caseId}/evidence/${evidenceId}/download`);
      if (res.data?.downloadUrl) window.open(res.data.downloadUrl, "_blank");
    } catch (err: any) {
      setWorkspaceError(err?.message || "Download restricted by citizen access grant.");
    }
  };

  const handleDownloadPacket = async (version: number) => {
    setWorkspaceError(null);
    try {
      const res = await api.get<{ downloadUrl: string }>(`/cases/${caseId}/packets/${version}/download`);
      if (res.data?.downloadUrl) window.open(res.data.downloadUrl, "_blank");
    } catch (err: any) {
      setWorkspaceError(err?.message || "Packet download restricted by citizen access grant.");
    }
  };

  const handlePreviewPacket = async (version: number) => {
    setWorkspaceError(null);
    setLoadingPreview(true);
    try {
      const res = await axiosInstance.get(`/cases/${caseId}/packets/${version}/file`, {
        responseType: "blob",
      });
      if (previewPacketUrl) window.URL.revokeObjectURL(previewPacketUrl);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      setPreviewPacketUrl(url);
      setPreviewingVersion(version);
    } catch (err: any) {
      setWorkspaceError(err?.message || "Packet preview restricted by citizen access grant.");
    } finally {
      setLoadingPreview(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (!data || !data.case) {
    return (
      <div className="p-12 text-center border rounded-2xl bg-card space-y-4">
        <AlertTriangle className="w-8 h-8 text-destructive mx-auto" />
        <h3 className="text-lg font-bold text-foreground">Access Restricted or Grant Expired</h3>
        <p className="text-xs text-muted-foreground">
          You do not possess an active access grant from the client to review this matter.
        </p>
        <Link to="/lawyer/dashboard">
          <Button variant="default" size="sm">
            Return to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  const { case: caseRecord, permissions } = data;
  const filteredComments = (comments || []).filter((c) => c.visibility === commentChannel);
  const aiSummary = caseRecord.aiRuns?.[0]?.normalizedOutput;

  return (
    <div className="space-y-6">
      <Link to="/lawyer/dashboard">
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Advocate Dashboard
        </Button>
      </Link>

      {/* Case Header Dossier Banner */}
      <Card className="border-border bg-card border-t-2 border-t-emerald-500">
        <CardContent className="p-6 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                {caseRecord.caseNumber}
              </span>
              <Badge variant="outline" className="text-xs">
                {caseRecord.category?.name}
              </Badge>
              <Badge variant="secondary" className="text-xs">
                Client: {caseRecord.owner?.fullName}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>Granted Scopes:</span>
              {permissions.canViewSummary && <Badge variant="success">Summary</Badge>}
              {permissions.canViewEvidence && <Badge variant="success">Evidence</Badge>}
              {permissions.canDownload && <Badge variant="success">Download PDF</Badge>}
            </div>
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-foreground">{caseRecord.title}</h1>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-2 border-t border-border/50">
            <span>
              Client Email: <strong className="text-foreground">{caseRecord.owner?.email}</strong>
            </span>
            {caseRecord.owner?.phone && (
              <span>
                Phone: <strong className="text-foreground">{caseRecord.owner.phone}</strong>
              </span>
            )}
            {caseRecord.city && (
              <span>
                Jurisdiction:{" "}
                <strong className="text-foreground">
                  {caseRecord.city}, {caseRecord.state || "India"}
                </strong>
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {workspaceError && (
        <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{workspaceError}</span>
        </div>
      )}

      {/* Workspace Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 w-full h-auto p-1 gap-1">
          <TabsTrigger value="brief" className="text-xs gap-1.5 py-2">
            <Scale className="w-3.5 h-3.5" /> Brief & Statutes
          </TabsTrigger>
          <TabsTrigger value="evidence" className="text-xs gap-1.5 py-2">
            <FileText className="w-3.5 h-3.5" /> Evidence ({caseRecord.evidence?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="timeline" className="text-xs gap-1.5 py-2">
            <Calendar className="w-3.5 h-3.5" /> Timeline ({caseRecord.timelineEvents?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="packets" className="text-xs gap-1.5 py-2">
            <Layers className="w-3.5 h-3.5" /> Court Dossier
          </TabsTrigger>
          <TabsTrigger value="notes" className="text-xs gap-1.5 py-2">
            <MessageSquare className="w-3.5 h-3.5" /> Notes
          </TabsTrigger>
          <TabsTrigger value="actions" className="text-xs gap-1.5 py-2">
            <CheckSquare className="w-3.5 h-3.5" /> Action Plan
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Brief, Statutory Provisions, Parties & Statements */}
        <TabsContent value="brief" className="space-y-4">
          {!permissions.canViewSummary ? (
            <Card className="p-8 text-center border-dashed border-border space-y-2">
              <Lock className="w-6 h-6 text-muted-foreground mx-auto" />
              <p className="text-sm font-bold">Case Summary Scope Not Granted</p>
              <p className="text-xs text-muted-foreground">
                The citizen has not enabled Summary viewing on this access grant.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {aiSummary && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-bold">AI Statutory Case Brief</CardTitle>
                    <CardDescription className="text-xs">
                      Synthesized factual summary and mapped Indian statutory provisions
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-xs sm:text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                      {aiSummary.summary}
                    </p>
                    {aiSummary.statutoryProvisions && aiSummary.statutoryProvisions.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                        {aiSummary.statutoryProvisions.map((p: any, idx: number) => (
                          <div key={idx} className="p-3 rounded-xl border border-border bg-muted/20 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold">{p.act}</span>
                              <Badge variant="accent" className="text-[10px]">
                                {p.section}
                              </Badge>
                            </div>
                            {p.applicabilityNote && (
                              <p className="text-[11px] text-muted-foreground">{p.applicabilityNote}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Citizen Statements */}
              <Card className="border-border bg-card">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold">
                    Citizen Statements ({caseRecord.statements?.length ?? 0})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {!caseRecord.statements || caseRecord.statements.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No compiled statements recorded yet.</p>
                  ) : (
                    caseRecord.statements.map((st) => (
                      <div key={st.id} className="p-4 rounded-xl border border-border bg-muted/20 space-y-1.5">
                        <Badge variant="outline" className="text-[10px]">
                          {st.type.replace(/_/g, " ")}
                        </Badge>
                        <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">{st.content}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Involved Parties */}
              {caseRecord.parties && caseRecord.parties.length > 0 && (
                <Card className="border-border bg-card">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold">Involved Parties</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {caseRecord.parties.map((p) => (
                      <Badge key={p.id} variant="secondary" className="text-xs py-1 px-2.5">
                        {p.name} {p.relationship ? `(${p.relationship})` : ""}
                      </Badge>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Evidence & OCR */}
        <TabsContent value="evidence" className="space-y-4">
          {!permissions.canViewEvidence ? (
            <Card className="p-8 text-center border-dashed border-border space-y-2">
              <Lock className="w-6 h-6 text-muted-foreground mx-auto" />
              <p className="text-sm font-bold">Evidence Scope Restricted</p>
              <p className="text-xs text-muted-foreground">
                The citizen has not granted Evidence viewing permission on this matter.
              </p>
            </Card>
          ) : !caseRecord.evidence || caseRecord.evidence.length === 0 ? (
            <Card className="p-8 text-center border-dashed border-border text-xs text-muted-foreground">
              No evidence documents uploaded by the citizen yet.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {caseRecord.evidence.map((ev) => (
                <Card key={ev.id} className="border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-bold text-foreground">{ev.originalName}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span>{formatBytes(parseInt(ev.fileSize, 10))}</span>
                      <span>•</span>
                      <span>{formatDate(ev.uploadedAt)}</span>
                      <span>•</span>
                      <span className="font-mono text-[10px]">SHA: {ev.sha256.slice(0, 12)}...</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {ev.extractedText && (
                      <Button variant="outline" size="sm" className="h-8 text-xs gap-1" onClick={() => setInspectingEvidence(ev)}>
                        <Eye className="w-3.5 h-3.5" /> OCR Text
                      </Button>
                    )}
                    {permissions.canDownload && (
                      <Button variant="default" size="sm" className="h-8 text-xs gap-1" onClick={() => handleDownloadEvidence(ev.id)}>
                        <Download className="w-3.5 h-3.5" /> Download
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Tab 3: Timeline & Facts */}
        <TabsContent value="timeline" className="space-y-4">
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold text-foreground">Verified Case Chronology</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Chronological ledger of events attested by the citizen client
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!caseRecord.timelineEvents || caseRecord.timelineEvents.length === 0 ? (
                <div className="p-8 text-center border border-dashed rounded-xl text-xs text-muted-foreground">
                  No chronological events recorded on this matter yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {caseRecord.timelineEvents.map((ev, idx) => (
                    <div key={ev.id} className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-foreground">
                          {idx + 1}. {ev.title}
                        </span>
                        {ev.eventDate && (
                          <span className="text-xs text-primary font-semibold">{formatDate(ev.eventDate)}</span>
                        )}
                      </div>
                      {ev.description && <p className="text-xs text-muted-foreground leading-relaxed">{ev.description}</p>}
                      <Badge variant="outline" className="text-[10px]">
                        Status: {ev.verificationStatus}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Court Dossier PDF */}
        <TabsContent value="packets" className="space-y-4">
          {!permissions.canDownload ? (
            <Card className="p-8 text-center border-dashed border-border space-y-2">
              <Lock className="w-6 h-6 text-muted-foreground mx-auto" />
              <p className="text-sm font-bold">PDF Download Permission Not Granted</p>
              <p className="text-xs text-muted-foreground">
                Ask the citizen to enable PDF Dossier downloads on your access grant.
              </p>
            </Card>
          ) : !caseRecord.packets || caseRecord.packets.length === 0 ? (
            <Card className="p-8 text-center border-dashed border-border text-xs text-muted-foreground">
              The citizen has not compiled a Court PDF Packet for this matter yet.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {caseRecord.packets.map((pkt) => (
                <Card key={pkt.id} className="border-border bg-card p-4 flex items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">Court Dossier v{pkt.version}.0</span>
                      <Badge variant="success" className="text-[10px]">
                        <ShieldCheck className="w-3 h-3 mr-1" /> SHA-256 Sealed
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Generated {formatDateTime(pkt.generatedAt)} • {pkt.sha256.slice(0, 16)}...
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 text-xs"
                      isLoading={loadingPreview && previewingVersion === pkt.version}
                      onClick={() => handlePreviewPacket(pkt.version)}
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview in Browser
                    </Button>
                    <Button size="sm" variant="default" className="gap-1.5 text-xs" onClick={() => handleDownloadPacket(pkt.version)}>
                      <Download className="w-3.5 h-3.5" /> Download PDF
                    </Button>
                  </div>
                </Card>
              ))}

              {previewPacketUrl && (
                <Card className="border-border bg-card overflow-hidden mt-3">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-muted/40">
                    <span className="text-xs font-bold text-foreground">
                      In-Browser Dossier Preview (v{previewingVersion}.0)
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs gap-1"
                      onClick={() => {
                        window.URL.revokeObjectURL(previewPacketUrl);
                        setPreviewPacketUrl(null);
                        setPreviewingVersion(null);
                      }}
                    >
                      <X className="w-3.5 h-3.5" /> Close Preview
                    </Button>
                  </div>
                  <iframe
                    src={previewPacketUrl}
                    title={`Court Dossier v${previewingVersion}.0 Preview`}
                    className="w-full h-[650px] bg-white"
                  />
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* Tab 5: Dual Channel Notes */}
        <TabsContent value="notes" className="space-y-4">
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base font-bold text-foreground">Matter Notes & Communication</CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Switch between client discussion and privileged internal work product
                  </CardDescription>
                </div>
                <div className="flex items-center gap-1 p-1 bg-muted rounded-lg border border-border">
                  <button
                    type="button"
                    onClick={() => setCommentChannel("SHARED_WITH_CITIZEN")}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                      commentChannel === "SHARED_WITH_CITIZEN"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Shared with Client
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommentChannel("PRIVATE_LAWYER_NOTE")}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition-all ${
                      commentChannel === "PRIVATE_LAWYER_NOTE"
                        ? "bg-amber-600 text-white shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Lock className="w-3 h-3" /> Private Notes
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {filteredComments.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic py-4 text-center">
                    No {commentChannel === "PRIVATE_LAWYER_NOTE" ? "private advocate notes" : "shared messages"} yet.
                  </p>
                ) : (
                  filteredComments.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="font-bold text-foreground">{c.author?.fullName || "Participant"}</span>
                        <span>{formatDateTime(c.createdAt)}</span>
                      </div>
                      <p className="text-xs text-foreground whitespace-pre-wrap">{c.content}</p>
                      {c.attachmentKey && c.attachmentName && (
                        <button
                          type="button"
                          onClick={() => handleOpenAttachment(c.id, c.attachmentName!)}
                          className="mt-1.5 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-card hover:bg-muted border border-border text-[11px] font-medium text-foreground transition-colors"
                        >
                          <FileText className="w-3.5 h-3.5 text-accent shrink-0" />
                          <span className="truncate max-w-[220px]">{c.attachmentName}</span>
                          {c.attachmentSize ? (
                            <span className="text-[10px] text-muted-foreground">({formatBytes(c.attachmentSize)})</span>
                          ) : null}
                          <Download className="w-3 h-3 text-muted-foreground shrink-0" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {commentFile && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-muted/50 border border-border text-xs">
                  <span className="flex items-center gap-1.5 truncate">
                    <Paperclip className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span className="truncate font-medium">{commentFile.name}</span>
                    <span className="text-[10px] text-muted-foreground shrink-0">({formatBytes(commentFile.size)})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCommentFile(null);
                      if (commentFileRef.current) commentFileRef.current.value = "";
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentInput.trim() && !commentFile) return;
                  postCommentMutation.mutate();
                }}
                className="flex gap-2 pt-2 border-t border-border"
              >
                <input
                  ref={commentFileRef}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setCommentFile(file);
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => commentFileRef.current?.click()}
                  disabled={postCommentMutation.isPending}
                  title="Attach file"
                  className="self-end px-2.5"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                </Button>
                <Textarea
                  rows={2}
                  placeholder={
                    commentChannel === "PRIVATE_LAWYER_NOTE"
                      ? "Add privileged internal legal strategy note (hidden from citizen)..."
                      : "Send advisory update to citizen..."
                  }
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  className="text-xs flex-1"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!commentInput.trim() && !commentFile}
                  isLoading={postCommentMutation.isPending}
                  className="self-end gap-1"
                >
                  <Send className="w-3.5 h-3.5" /> Post
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 6: Action Plan */}
        <TabsContent value="actions" className="space-y-4">
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold text-foreground">Citizen Action Plan</CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Assign follow-up tasks (e.g., obtain bank statement, send registered notice) directly to the client
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newActionTitle.trim()) return;
                  createActionMutation.mutate();
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <Input
                  placeholder="New action item for citizen..."
                  value={newActionTitle}
                  onChange={(e) => setNewActionTitle(e.target.value)}
                  className="text-xs flex-1"
                />
                <Input
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={newActionDue}
                  onChange={(e) => setNewActionDue(e.target.value)}
                  className="text-xs sm:w-44"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!newActionTitle.trim()}
                  isLoading={createActionMutation.isPending}
                  className="gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Assign Task
                </Button>
              </form>

              <div className="space-y-2">
                {!caseRecord.actionItems || caseRecord.actionItems.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">No action items assigned yet.</p>
                ) : (
                  caseRecord.actionItems.map((item) => {
                    const done = item.status === "COMPLETED";
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl border border-border bg-muted/20 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => toggleActionMutation.mutate({ itemId: item.id, currentStatus: item.status })}
                          className="flex items-center gap-2.5 text-left flex-1"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-muted-foreground shrink-0" />
                          )}
                          <span className={`text-xs font-medium ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                            {item.title}
                          </span>
                          {item.createdBy?.role === "LAWYER" ? (
                            <Badge variant="success" className="text-[10px] shrink-0">
                              Assigned by Advocate
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] shrink-0">
                              Citizen Task
                            </Badge>
                          )}
                        </button>
                        {item.dueDate && (
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            Due {formatDate(item.dueDate)}
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* OCR Text Inspector Modal */}
      <Dialog open={!!inspectingEvidence} onOpenChange={(o) => !o && setInspectingEvidence(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">{inspectingEvidence?.originalName}</DialogTitle>
            <DialogDescription className="text-xs font-mono">
              SHA-256: {inspectingEvidence?.sha256}
            </DialogDescription>
          </DialogHeader>
          <div className="p-4 rounded-xl bg-muted/50 border border-border text-xs leading-relaxed max-h-80 overflow-y-auto whitespace-pre-wrap">
            {inspectingEvidence?.extractedText || "No text extracted."}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
