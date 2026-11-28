import { useState, useEffect } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Sparkles,
  FileText,
  Calendar,
  Layers,
  KeyRound,
  MessageSquare,
  Clock,
  MapPin,
  Scale,
  Users,
  Plus,
  Trash2,
  Radio,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Card, CardContent } from "../../components/ui/Card";
import { Input } from "../../components/ui/Input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../components/ui/Tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/Dialog";
import { Skeleton } from "../../components/ui/Skeleton";
import { formatDate } from "../../lib/utils";

// Tab Subcomponents
import { InterviewChat } from "../../components/citizen/InterviewChat";
import { EvidenceManager } from "../../components/citizen/EvidenceManager";
import { TimelineVerification } from "../../components/citizen/TimelineVerification";
import { PacketViewer } from "../../components/citizen/PacketViewer";
import { ConsultationAndGrants } from "../../components/citizen/ConsultationAndGrants";
import { CaseCollaboration } from "../../components/citizen/CaseCollaboration";
import { CaseBriefPanel } from "../../components/citizen/CaseBriefPanel";

export interface CaseDetail {
  id: string;
  caseNumber: string;
  title: string;
  status: string;
  priority: string;
  description?: string | null;
  incidentDate?: string | null;
  city?: string | null;
  state?: string | null;
  createdAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  parties?: Array<{
    id: string;
    name: string;
    relationship?: string | null;
    organization?: string | null;
    contactInfo?: string | null;
    description?: string | null;
  }>;
  _count?: {
    evidence: number;
    timelineEvents: number;
    statements: number;
    packets: number;
    comments: number;
  };
}

const VALID_TABS = new Set(["interview", "brief", "evidence", "timeline", "packet", "advocates", "collaboration"]);

export function CaseDetailPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(
    initialTab && VALID_TABS.has(initialTab) ? initialTab : "interview"
  );
  const [sseConnected, setSseConnected] = useState(false);

  // Party Management Modal State
  const [showPartiesModal, setShowPartiesModal] = useState(false);
  const [partyName, setPartyName] = useState("");
  const [partyRole, setPartyRole] = useState("Opposing Party");
  const [partyOrg, setPartyOrg] = useState("");
  const [partyContact, setPartyContact] = useState("");

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && VALID_TABS.has(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const { data: caseData, isLoading, refetch } = useQuery<CaseDetail>({
    queryKey: ["case-details", caseId],
    queryFn: async () => {
      const res = await api.get<CaseDetail>(`/cases/${caseId}`);
      return res.data!;
    },
    enabled: !!caseId,
  });

  // Live SSE Subscription for the entire Case Workspace
  useEffect(() => {
    if (!caseId) return;
    const token = localStorage.getItem("nyayapacket_token");
    if (!token) return;

    const baseUrl = import.meta.env.VITE_API_URL || "/api/v1";
    const eventSource = new EventSource(`${baseUrl}/cases/${caseId}/events?token=${encodeURIComponent(token)}`);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "CONNECTED") {
          setSseConnected(true);
        } else if (data.type === "EVIDENCE_UPDATED") {
          queryClient.invalidateQueries({ queryKey: ["case-evidence", caseId] });
          queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
        } else if (data.type === "TIMELINE_UPDATED") {
          queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
          queryClient.invalidateQueries({ queryKey: ["ai-runs", caseId] });
          queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
        } else if (data.type === "PACKET_UPDATED") {
          queryClient.invalidateQueries({ queryKey: ["case-packets", caseId] });
          queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
        }
      } catch {
        // Ignore heartbeat / non-JSON comments
      }
    };

    eventSource.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      eventSource.close();
      setSseConnected(false);
    };
  }, [caseId, queryClient]);

  const addPartyMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cases/${caseId}/parties`, {
        name: partyName.trim(),
        relationship: partyRole,
        organization: partyOrg.trim() || undefined,
        contactInfo: partyContact.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: () => {
      setPartyName("");
      setPartyOrg("");
      setPartyContact("");
      refetch();
    },
  });

  const deletePartyMutation = useMutation({
    mutationFn: async (partyId: string) => {
      await api.delete(`/cases/${caseId}/parties/${partyId}`);
    },
    onSuccess: () => {
      refetch();
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (!caseData || !caseId) {
    return (
      <div className="p-12 text-center border rounded-2xl bg-card space-y-4">
        <h3 className="text-lg font-bold text-foreground">Matter Not Found</h3>
        <p className="text-xs text-muted-foreground">
          The requested case record does not exist or access is restricted.
        </p>
        <Link to="/dashboard">
          <Button variant="default" size="sm">
            Return to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "NEW_CASE":
      case "INTERVIEW_IN_PROGRESS":
        return <Badge variant="accent">Intake Phase</Badge>;
      case "EVIDENCE_COLLECTION":
        return <Badge variant="secondary">Evidence Upload</Badge>;
      case "AI_DRAFT_GENERATED":
      case "CITIZEN_VERIFICATION":
        return <Badge variant="warning">Verification Needed</Badge>;
      case "READY_FOR_LAWYER":
        return <Badge variant="success">Court Packet Ready</Badge>;
      case "ACTION_PLAN_ACTIVE":
        return <Badge variant="default">Counsel Active</Badge>;
      case "CLOSED":
        return <Badge variant="outline">Closed</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Live Stream Indicator */}
      <div className="flex items-center justify-between gap-2">
        <Link to="/dashboard">
          <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Legal Matters
          </Button>
        </Link>

        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
              sseConnected
                ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400"
                : "border-border bg-muted/30"
            }`}
          >
            <Radio className={`w-3 h-3 ${sseConnected ? "animate-pulse" : ""}`} />
            {sseConnected ? "Live Sync Active" : "Connecting..."}
          </span>
        </div>
      </div>

      {/* Case Header Dossier Banner */}
      <Card className="border-border/80 border-t-2 border-t-primary bg-card shadow-sm overflow-hidden">
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-md">
                {caseData.caseNumber}
              </span>
              <Badge variant="outline" className="text-xs">
                {caseData.category?.name}
              </Badge>
              {getStatusBadge(caseData.status)}
              {caseData.priority && caseData.priority !== "NORMAL" && (
                <Badge variant={caseData.priority === "URGENT" ? "destructive" : "warning"} className="text-[10px]">
                  {caseData.priority}
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {caseData.incidentDate && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Incident: {formatDate(caseData.incidentDate)}
                </span>
              )}
              {caseData.city && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {caseData.city}
                  {caseData.state ? `, ${caseData.state}` : ""}
                </span>
              )}
            </div>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
            {caseData.title}
          </h1>

          {/* Involved Parties Bar with Manage Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/60 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground font-semibold inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> Parties:
              </span>
              {caseData.parties && caseData.parties.length > 0 ? (
                caseData.parties.map((p) => (
                  <Badge key={p.id} variant="secondary" className="text-xs">
                    {p.name} {p.relationship ? `(${p.relationship})` : ""}
                  </Badge>
                ))
              ) : (
                <span className="text-muted-foreground italic">No opposing parties added</span>
              )}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-[11px] gap-1"
              onClick={() => setShowPartiesModal(true)}
            >
              <Plus className="w-3 h-3" /> Manage Parties
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Navigation Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-5">
        <TabsList className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 w-full h-auto p-1 gap-1">
          <TabsTrigger value="interview" className="gap-1.5 text-xs py-2">
            <Sparkles className="w-3.5 h-3.5" /> AI Interview
          </TabsTrigger>
          <TabsTrigger value="brief" className="gap-1.5 text-xs py-2">
            <Scale className="w-3.5 h-3.5" /> Legal Brief
          </TabsTrigger>
          <TabsTrigger value="evidence" className="gap-1.5 text-xs py-2">
            <FileText className="w-3.5 h-3.5" /> Evidence ({caseData._count?.evidence ?? 0})
          </TabsTrigger>
          <TabsTrigger value="timeline" className="gap-1.5 text-xs py-2">
            <Calendar className="w-3.5 h-3.5" /> Timeline ({caseData._count?.timelineEvents ?? 0})
          </TabsTrigger>
          <TabsTrigger value="packet" className="gap-1.5 text-xs py-2">
            <Layers className="w-3.5 h-3.5" /> Court Packet
          </TabsTrigger>
          <TabsTrigger value="advocates" className="gap-1.5 text-xs py-2">
            <KeyRound className="w-3.5 h-3.5" /> Advocates
          </TabsTrigger>
          <TabsTrigger value="collaboration" className="gap-1.5 text-xs py-2">
            <MessageSquare className="w-3.5 h-3.5" /> Collaboration
          </TabsTrigger>
        </TabsList>

        <TabsContent value="interview" className="focus-visible:outline-none">
          <InterviewChat
            caseId={caseId}
            onStatementCompiled={() => {
              refetch();
              handleTabChange("brief");
            }}
          />
        </TabsContent>

        <TabsContent value="brief" className="focus-visible:outline-none">
          <CaseBriefPanel caseId={caseId} onNavigateTab={handleTabChange} />
        </TabsContent>

        <TabsContent value="evidence" className="focus-visible:outline-none">
          <EvidenceManager caseId={caseId} />
        </TabsContent>

        <TabsContent value="timeline" className="focus-visible:outline-none">
          <TimelineVerification caseId={caseId} />
        </TabsContent>

        <TabsContent value="packet" className="focus-visible:outline-none">
          <PacketViewer caseId={caseId} />
        </TabsContent>

        <TabsContent value="advocates" className="focus-visible:outline-none">
          <ConsultationAndGrants caseId={caseId} />
        </TabsContent>

        <TabsContent value="collaboration" className="focus-visible:outline-none">
          <CaseCollaboration caseId={caseId} />
        </TabsContent>
      </Tabs>

      {/* Manage Parties Modal */}
      <Dialog open={showPartiesModal} onOpenChange={setShowPartiesModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Manage Involved Parties</DialogTitle>
            <DialogDescription className="text-xs">
              Add or remove opposing parties, organizations, or witnesses linked to {caseData.caseNumber}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {/* Existing Parties */}
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(caseData.parties || []).length === 0 ? (
                <p className="text-xs text-muted-foreground italic">No parties recorded yet.</p>
              ) : (
                (caseData.parties || []).map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-lg border border-border bg-muted/20 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-xs font-bold text-foreground">{p.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.relationship || "Party"}
                        {p.organization ? ` • ${p.organization}` : ""}
                        {p.contactInfo ? ` • ${p.contactInfo}` : ""}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => deletePartyMutation.mutate(p.id)}
                      disabled={deletePartyMutation.isPending}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            {/* Add Party Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!partyName.trim()) return;
                addPartyMutation.mutate();
              }}
              className="space-y-3 pt-3 border-t border-border"
            >
              <p className="text-xs font-bold text-foreground">Add New Party</p>
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  placeholder="Full Name / Entity *"
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  required
                />
                <select
                  className="h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs"
                  value={partyRole}
                  onChange={(e) => setPartyRole(e.target.value)}
                >
                  <option value="Opposing Party">Opposing Party</option>
                  <option value="Landlord">Landlord</option>
                  <option value="Employer">Employer</option>
                  <option value="Vendor / Merchant">Vendor / Merchant</option>
                  <option value="Witness / Third Party">Witness / Third Party</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Input
                  placeholder="Organization (optional)"
                  value={partyOrg}
                  onChange={(e) => setPartyOrg(e.target.value)}
                />
                <Input
                  placeholder="Phone / Email (optional)"
                  value={partyContact}
                  onChange={(e) => setPartyContact(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowPartiesModal(false)}>
                  Close
                </Button>
                <Button type="submit" size="sm" isLoading={addPartyMutation.isPending} disabled={!partyName.trim()}>
                  Add Party
                </Button>
              </div>
            </form>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
