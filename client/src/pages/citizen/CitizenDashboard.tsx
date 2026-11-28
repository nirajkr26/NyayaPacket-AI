import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FolderLock,
  PlusCircle,
  Calendar,
  AlertTriangle,
  ArrowRight,
  Search,
  Clock,
  Shield,
  Sparkles,
  Zap,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  CheckCircle2,
  Circle,
  FileText,
  Users,
  MapPin,
  SlidersHorizontal,
  X,
  Activity,
  Archive,
  Scale,
  Video,
  ExternalLink,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { useAuth } from "../../context/AuthContext";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { Skeleton } from "../../components/ui/Skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/Dialog";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../../components/ui/Table";
import { formatDate, formatDateTime, cn } from "../../lib/utils";
import { INDIAN_STATES_UTS, INDIAN_STATE_CITIES } from "../../lib/indianLocations";

export interface CaseListItem {
  id: string;
  caseNumber: string;
  title: string;
  description?: string | null;
  status: string;
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  incidentDate?: string | null;
  city?: string | null;
  state?: string | null;
  createdAt: string;
  updatedAt: string;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  _count?: {
    evidence: number;
    timelineEvents: number;
    parties: number;
    packets: number;
    accessGrants: number;
    actionItems: number;
  };
}

interface UrgentActionItem {
  id: string;
  title: string;
  status: string;
  dueDate?: string | null;
  createdBy?: {
    id: string;
    fullName: string;
    role: string;
  } | null;
  case: {
    id: string;
    caseNumber: string;
    title: string;
  };
}

interface CitizenConsultationItem {
  id: string;
  caseId?: string | null;
  mode: "ONLINE" | "IN_PERSON";
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "RESCHEDULE_REQUESTED" | "COMPLETED";
  preferredAt?: string | null;
  scheduledAt?: string | null;
  meetingLink?: string | null;
  location?: string | null;
  createdAt: string;
  lawyer?: {
    id: string;
    barCouncilNumber?: string;
    user?: {
      fullName: string;
    };
  };
  case?: {
    id: string;
    caseNumber: string;
    title: string;
  } | null;
}

interface RecentActivityItem {
  id: string;
  oldStatus?: string | null;
  newStatus: string;
  note?: string | null;
  createdAt: string;
  case: {
    id: string;
    caseNumber: string;
    title: string;
  };
}

interface DashboardStats {
  totalCases: number;
  activeCases: number;
  verificationNeeded: number;
  pendingConsultations: number;
  pendingActionItems: number;
  urgentActionItems?: UrgentActionItem[];
  recentActivity?: RecentActivityItem[];
}

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
}

const LIFECYCLE_STAGES = [
  { key: "INTAKE", label: "Intake" },
  { key: "EVIDENCE", label: "Evidence" },
  { key: "TIMELINE", label: "Timeline" },
  { key: "VERIFIED", label: "Sign-off" },
  { key: "READY", label: "Dossier" },
];

function getLifecycleStepIndex(c: CaseListItem): number {
  if (c.status === "READY_FOR_LAWYER" || c.status === "ACTION_PLAN_ACTIVE" || c.status === "CLOSED") return 4;
  if (c.status === "CITIZEN_VERIFICATION") return 3;
  if ((c._count?.timelineEvents || 0) > 0) return 2;
  if (c.status === "EVIDENCE_COLLECTION" || (c._count?.evidence || 0) > 0) return 1;
  return 0;
}

function getNextRecommendedAction(c: CaseListItem): { label: string; tab?: string } {
  switch (c.status) {
    case "NEW_CASE":
    case "INTERVIEW_IN_PROGRESS":
      return { label: "Continue AI Intake", tab: "interview" };
    case "EVIDENCE_COLLECTION":
      return { label: "Upload Evidence", tab: "evidence" };
    case "CITIZEN_VERIFICATION":
      return { label: "Verify Timeline", tab: "timeline" };
    case "READY_FOR_LAWYER":
      return { label: "View Court Dossier", tab: "packets" };
    case "ACTION_PLAN_ACTIVE":
      return { label: "Open Collaboration", tab: "collaboration" };
    default:
      return { label: "Open Matter" };
  }
}

export function CitizenDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"createdAt" | "updatedAt" | "incidentDate" | "priority">("createdAt");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Edit Modal State
  const [editingCase, setEditingCase] = useState<CaseListItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] = useState<CaseListItem["priority"]>("NORMAL");
  const [editIncidentDate, setEditIncidentDate] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editIsCustomCity, setEditIsCustomCity] = useState(false);
  const [editState, setEditState] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  // Delete Confirmation State
  const [deletingCase, setDeletingCase] = useState<CaseListItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Fetch dashboard metrics & action feed
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["citizen-stats"],
    queryFn: async () => {
      const res = await api.get<DashboardStats>("/cases/dashboard/stats");
      return (
        res.data || {
          totalCases: 0,
          activeCases: 0,
          verificationNeeded: 0,
          pendingConsultations: 0,
          pendingActionItems: 0,
          urgentActionItems: [],
          recentActivity: [],
        }
      );
    },
  });

  // Fetch case list
  const { data: cases, isLoading: casesLoading } = useQuery<CaseListItem[]>({
    queryKey: ["citizen-cases"],
    queryFn: async () => {
      const res = await api.get<CaseListItem[]>("/cases?limit=100");
      return res.data || [];
    },
  });

  // Fetch categories for filter & dynamic launchpad
  const { data: categories } = useQuery<CategoryItem[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await api.get<CategoryItem[]>("/categories");
      return res.data || [];
    },
  });

  // Fetch citizen consultations for dashboard summary & upcoming meetings card
  const { data: consultations, isLoading: consultationsLoading } = useQuery<CitizenConsultationItem[]>({
    queryKey: ["citizen-consultations-summary"],
    queryFn: async () => {
      const res = await api.get<CitizenConsultationItem[]>("/consultations/my");
      return res.data || [];
    },
  });

  const upcomingConsultations = useMemo(() => {
    return (consultations || [])
      .filter((c) => c.status === "PENDING" || c.status === "ACCEPTED" || c.status === "RESCHEDULE_REQUESTED")
      .sort((a, b) => {
        const ta = new Date(a.scheduledAt || a.preferredAt || a.createdAt).getTime();
        const tb = new Date(b.scheduledAt || b.preferredAt || b.createdAt).getTime();
        return ta - tb;
      });
  }, [consultations]);

  // Quick seed sample case mutation
  const seedCaseMutation = useMutation({
    mutationFn: async () => {
      const consumerCat =
        categories?.find((c) => c.slug.includes("consumer") || c.name.toLowerCase().includes("consumer")) ||
        categories?.[0];

      if (!consumerCat) {
        throw new Error("No active dispute categories available.");
      }

      const res = await api.post("/cases", {
        categoryId: consumerCat.id,
        title: "Defective Laptop & Warranty Denial Claim",
        priority: "HIGH",
        description:
          "Purchased gaming laptop from TechRetail India on October 14. Motherboard failed within 10 days of delivery. Authorized service center denied warranty claim citing frivolous wear-and-tear.",
        incidentDate: "2026-10-14",
        city: "Bengaluru",
        state: "Karnataka",
        parties: [
          {
            name: "TechRetail India Private Limited",
            relationship: "Vendor / Merchant",
            organization: "TechRetail E-Commerce",
            contactInfo: "support@techretail.in",
            description: "Authorized online electronics seller",
          },
        ],
      });
      return res.data;
    },
    onSuccess: (newCase) => {
      queryClient.invalidateQueries({ queryKey: ["citizen-cases"] });
      queryClient.invalidateQueries({ queryKey: ["citizen-stats"] });
      if (newCase?.id) {
        navigate(`/dashboard/cases/${newCase.id}`);
      }
    },
  });

  // Update case mutation
  const updateCaseMutation = useMutation({
    mutationFn: async (payload: { id: string; data: Record<string, any> }) => {
      const res = await api.patch(`/cases/${payload.id}`, payload.data);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["citizen-cases"] });
      queryClient.invalidateQueries({ queryKey: ["citizen-stats"] });
      setEditingCase(null);
      setEditError(null);
    },
    onError: (err: any) => {
      setEditError(err?.message || "Failed to update matter details.");
    },
  });

  // Archive case mutation
  const archiveCaseMutation = useMutation({
    mutationFn: async (caseId: string) => {
      const res = await api.patch(`/cases/${caseId}`, {
        status: "ARCHIVED",
        statusNote: "Archived by citizen from dashboard",
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["citizen-cases"] });
      queryClient.invalidateQueries({ queryKey: ["citizen-stats"] });
    },
  });

  // Delete case mutation
  const deleteCaseMutation = useMutation({
    mutationFn: async (caseId: string) => {
      const res = await api.delete(`/cases/${caseId}`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["citizen-cases"] });
      queryClient.invalidateQueries({ queryKey: ["citizen-stats"] });
      setDeletingCase(null);
      setDeleteError(null);
    },
    onError: (err: any) => {
      setDeleteError(err?.message || "Unable to delete this matter.");
    },
  });

  // Toggle action item completion directly from dashboard
  const toggleActionItemMutation = useMutation({
    mutationFn: async ({ caseId, itemId }: { caseId: string; itemId: string }) => {
      const res = await api.patch(`/cases/${caseId}/action-items/${itemId}`, {
        status: "COMPLETED",
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["citizen-stats"] });
      queryClient.invalidateQueries({ queryKey: ["citizen-cases"] });
    },
  });

  const openEditModal = (c: CaseListItem) => {
    setEditingCase(c);
    setEditTitle(c.title);
    setEditPriority(c.priority || "NORMAL");
    setEditIncidentDate(c.incidentDate ? c.incidentDate.slice(0, 10) : "");
    setEditCity(c.city || "");
    setEditState(c.state || "");
    setEditDescription(c.description || "");
    setEditError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCase) return;
    if (editTitle.trim().length < 3) {
      setEditError("Matter title must be at least 3 characters.");
      return;
    }
    updateCaseMutation.mutate({
      id: editingCase.id,
      data: {
        title: editTitle.trim(),
        priority: editPriority,
        incidentDate: editIncidentDate || null,
        city: editCity.trim() || null,
        state: editState.trim() || null,
        description: editDescription.trim() || null,
      },
    });
  };

  const priorityRank: Record<string, number> = { URGENT: 4, HIGH: 3, NORMAL: 2, LOW: 1 };

  const filteredCases = useMemo(() => {
    const list = (cases || []).filter((c) => {
      const term = search.toLowerCase().trim();
      const matchesSearch =
        !term ||
        c.title.toLowerCase().includes(term) ||
        c.caseNumber.toLowerCase().includes(term) ||
        c.category?.name?.toLowerCase().includes(term) ||
        (c.city || "").toLowerCase().includes(term);

      if (!matchesSearch) return false;
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && c.priority !== priorityFilter) return false;
      if (categoryFilter !== "ALL" && c.category?.id !== categoryFilter) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "priority") {
        return (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
      }
      if (sortBy === "incidentDate") {
        const da = a.incidentDate ? new Date(a.incidentDate).getTime() : 0;
        const db = b.incidentDate ? new Date(b.incidentDate).getTime() : 0;
        return db - da;
      }
      if (sortBy === "updatedAt") {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [cases, search, statusFilter, priorityFilter, categoryFilter, sortBy]);

  const hasActiveFilters =
    search.trim().length > 0 || statusFilter !== "ALL" || priorityFilter !== "ALL" || categoryFilter !== "ALL";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setPriorityFilter("ALL");
    setCategoryFilter("ALL");
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "NEW_CASE":
      case "INTERVIEW_IN_PROGRESS":
        return (
          <Badge variant="secondary" className="text-[10px]">
            In Intake
          </Badge>
        );
      case "EVIDENCE_COLLECTION":
        return (
          <Badge variant="accent" className="text-[10px]">
            Evidence Phase
          </Badge>
        );
      case "CITIZEN_VERIFICATION":
        return (
          <Badge variant="warning" className="text-[10px]">
            Sign-off Needed
          </Badge>
        );
      case "READY_FOR_LAWYER":
        return (
          <Badge variant="success" className="text-[10px]">
            Dossier Ready
          </Badge>
        );
      case "ACTION_PLAN_ACTIVE":
        return (
          <Badge variant="default" className="text-[10px]">
            Advocate Active
          </Badge>
        );
      case "ARCHIVED":
        return (
          <Badge variant="outline" className="text-[10px] text-muted-foreground">
            Archived
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px]">
            {status}
          </Badge>
        );
    }
  };

  const getPriorityBadge = (priority: CaseListItem["priority"]) => {
    switch (priority) {
      case "URGENT":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            Urgent
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/20">
            High
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-muted text-muted-foreground">
            Low
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Command Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
              Legal Matters
            </h1>
            <Badge variant="outline" className="text-[10px] font-semibold gap-1 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/5">
              <Shield className="w-3 h-3" /> Zero-Trust Vault
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Welcome back, <span className="font-semibold text-foreground">{user?.fullName || "Citizen"}</span>. Manage your disputes, verify facts, and share court-ready dossiers with advocates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs font-semibold h-10"
            onClick={() => seedCaseMutation.mutate()}
            isLoading={seedCaseMutation.isPending}
            title="Create a pre-populated sample consumer case to explore the workspace"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Sample Matter</span>
          </Button>
          <Link to="/dashboard/cases/new">
            <Button variant="default" size="default" className="gap-2 font-bold shadow-sm h-10">
              <PlusCircle className="w-4 h-4" /> New Legal Matter
            </Button>
          </Link>
        </div>
      </div>

      {/* Compact Actionable Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={cn(
            "text-left p-4 rounded-xl border bg-card/80 transition-all hover:border-primary/40 flex items-center justify-between",
            statusFilter === "ALL" ? "border-primary/40 ring-1 ring-primary/15" : "border-border/80"
          )}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Active Matters</p>
            {statsLoading ? (
              <Skeleton className="h-7 w-12 mt-1" />
            ) : (
              <p className="text-2xl font-black text-foreground mt-0.5">
                {stats?.activeCases ?? 0}
                <span className="text-xs font-normal text-muted-foreground ml-1.5">/ {stats?.totalCases ?? 0} total</span>
              </p>
            )}
          </div>
          <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
            <FolderLock className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "CITIZEN_VERIFICATION" ? "ALL" : "CITIZEN_VERIFICATION")}
          className={cn(
            "text-left p-4 rounded-xl border bg-card/80 transition-all hover:border-rose-500/40 flex items-center justify-between",
            statusFilter === "CITIZEN_VERIFICATION" ? "border-rose-500/60 ring-1 ring-rose-500/20" : "border-border/80"
          )}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Awaiting Sign-off</p>
            {statsLoading ? (
              <Skeleton className="h-7 w-12 mt-1" />
            ) : (
              <p className="text-2xl font-black text-rose-500 mt-0.5">{stats?.verificationNeeded ?? 0}</p>
            )}
          </div>
          <div className="w-9 h-9 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </button>

        <div className="p-4 rounded-xl border border-border/80 bg-card/80 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Open Action Items</p>
            {statsLoading ? (
              <Skeleton className="h-7 w-12 mt-1" />
            ) : (
              <p className="text-2xl font-black text-amber-500 mt-0.5">{stats?.pendingActionItems ?? 0}</p>
            )}
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <Link
          to="/lawyers"
          className="p-4 rounded-xl border border-border/80 bg-card/80 hover:border-emerald-500/40 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Consultations</p>
            {statsLoading || consultationsLoading ? (
              <Skeleton className="h-7 w-12 mt-1" />
            ) : (
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {upcomingConsultations.length || stats?.pendingConsultations || 0}
              </p>
            )}
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Calendar className="w-4 h-4" />
          </div>
        </Link>
      </div>

      {/* Main Workspace Grid: Matters List (8 cols) + Action Queue & Feed (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left/Main Column */}
        <div className="xl:col-span-8 space-y-4">
          {/* Command Toolbar */}
          <div className="p-3 rounded-xl border border-border/80 bg-card/60 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by title, case #, category, or city..."
                  className="pl-9 text-xs h-9 bg-background/80"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-border bg-background/80 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    aria-label="Card view"
                    className={cn(
                      "p-1.5 rounded-md transition-colors",
                      viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    aria-label="Table view"
                    className={cn(
                      "p-1.5 rounded-md transition-colors",
                      viewMode === "table" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Secondary Filters Row */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground mr-1">
                <SlidersHorizontal className="w-3 h-3" /> Filters:
              </span>

              <select
                aria-label="Filter by Status"
                className="h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses ({cases?.length || 0})</option>
                <option value="NEW_CASE">New Intake</option>
                <option value="INTERVIEW_IN_PROGRESS">Interview In Progress</option>
                <option value="EVIDENCE_COLLECTION">Evidence Phase</option>
                <option value="CITIZEN_VERIFICATION">Sign-off Needed</option>
                <option value="READY_FOR_LAWYER">Dossier Ready</option>
                <option value="ACTION_PLAN_ACTIVE">Advocate Active</option>
                <option value="ARCHIVED">Archived</option>
              </select>

              <select
                aria-label="Filter by Priority"
                className="h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="ALL">All Priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="NORMAL">Normal</option>
                <option value="LOW">Low</option>
              </select>

              {categories && categories.length > 0 && (
                <select
                  aria-label="Filter by Category"
                  className="h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary max-w-[180px]"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Sort Matters"
                className="h-8 px-2.5 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary ml-auto"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
              >
                <option value="createdAt">Sort: Newest First</option>
                <option value="updatedAt">Sort: Recently Updated</option>
                <option value="priority">Sort: Highest Urgency</option>
                <option value="incidentDate">Sort: Incident Date</option>
              </select>

              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 px-2 text-xs gap-1 text-muted-foreground">
                  <X className="w-3 h-3" /> Reset
                </Button>
              )}
            </div>
          </div>

          {/* Matter List Content */}
          {casesLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <Card key={i} className="p-5 space-y-3">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-5 w-20" />
                  </div>
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                </Card>
              ))}
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="rounded-2xl border border-border/80 bg-card/60 p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-accent" />
                    <h3 className="text-base font-bold text-foreground">
                      {hasActiveFilters ? "No Matching Legal Matters" : "Start Your First Legal Dossier"}
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {hasActiveFilters
                      ? "Try adjusting your search or filter criteria, or start a new matter."
                      : "Select a dispute domain below to launch guided AI intake and build a court-ready evidence dossier."}
                  </p>
                </div>
                {hasActiveFilters && (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear All Filters
                  </Button>
                )}
              </div>

              {/* Dynamic Categories from API */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(categories || []).slice(0, 6).map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/dashboard/cases/new?category=${encodeURIComponent(cat.slug)}`}
                    className="p-4 rounded-xl border border-border/80 bg-background/70 hover:border-primary/50 hover:shadow-md transition-all flex items-start justify-between gap-3 group"
                  >
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                        {cat.name}
                      </h4>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                        {cat.description || "Structured AI intake, evidence vault, and statutory mapping."}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                  </Link>
                ))}
              </div>
            </div>
          ) : viewMode === "table" ? (
            <Card className="border-border/80 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Matter</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead className="text-center">Assets</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCases.map((c) => {
                    const nextAction = getNextRecommendedAction(c);
                    return (
                      <TableRow key={c.id} className="group">
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                                {c.caseNumber}
                              </span>
                              <span className="text-[11px] text-muted-foreground">{c.category?.name}</span>
                            </div>
                            <Link
                              to={`/dashboard/cases/${c.id}`}
                              className="text-sm font-bold text-foreground hover:text-primary transition-colors block line-clamp-1"
                            >
                              {c.title}
                            </Link>
                          </div>
                        </TableCell>
                        <TableCell>{getStatusBadge(c.status)}</TableCell>
                        <TableCell>{getPriorityBadge(c.priority) || <span className="text-xs text-muted-foreground">Normal</span>}</TableCell>
                        <TableCell className="text-center">
                          <div className="inline-flex items-center gap-2.5 text-xs text-muted-foreground">
                            <span title="Evidence files">{c._count?.evidence ?? 0} docs</span>
                            <span>•</span>
                            <span title="Timeline events">{c._count?.timelineEvents ?? 0} events</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Edit matter details"
                              onClick={() => openEditModal(c)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Link to={`/dashboard/cases/${c.id}${nextAction.tab ? `?tab=${nextAction.tab}` : ""}`}>
                              <Button variant="default" size="sm" className="h-8 text-xs">
                                Open
                              </Button>
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          ) : (
            <div className="space-y-3.5">
              {filteredCases.map((c) => {
                const activeStageIdx = getLifecycleStepIndex(c);
                const nextAction = getNextRecommendedAction(c);
                return (
                  <Card
                    key={c.id}
                    className="border-border/80 bg-card hover:border-primary/40 hover:shadow-md transition-all overflow-hidden group"
                  >
                    <CardContent className="p-5 space-y-4">
                      {/* Header row */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1.5 flex-1 min-w-[220px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
                              {c.caseNumber}
                            </span>
                            <Badge variant="outline" className="text-[10px]">
                              {c.category?.name || "General Dispute"}
                            </Badge>
                            {getPriorityBadge(c.priority)}
                          </div>
                          <Link to={`/dashboard/cases/${c.id}`} className="block">
                            <h3 className="text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors leading-snug">
                              {c.title}
                            </h3>
                          </Link>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {getStatusBadge(c.status)}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            title="Edit matter details"
                            onClick={() => openEditModal(c)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          {c.status !== "ARCHIVED" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-amber-600"
                              title="Archive matter"
                              onClick={() => archiveCaseMutation.mutate(c.id)}
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            title="Delete matter"
                            onClick={() => {
                              setDeleteError(null);
                              setDeletingCase(c);
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* 5-Stage Lifecycle Stepper */}
                      <div className="pt-1">
                        <div className="grid grid-cols-5 gap-1.5">
                          {LIFECYCLE_STAGES.map((stage, idx) => {
                            const completed = idx <= activeStageIdx;
                            const current = idx === activeStageIdx;
                            return (
                              <div key={stage.key} className="space-y-1">
                                <div
                                  className={cn(
                                    "h-1.5 rounded-full transition-colors",
                                    completed
                                      ? current
                                        ? "bg-amber-500"
                                        : "bg-emerald-500"
                                      : "bg-muted"
                                  )}
                                />
                                <p
                                  className={cn(
                                    "text-[10px] font-medium truncate",
                                    current
                                      ? "text-foreground font-bold"
                                      : completed
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-muted-foreground"
                                  )}
                                >
                                  {stage.label}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Metadata & Counts Row */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          {c.incidentDate && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" /> {formatDate(c.incidentDate)}
                            </span>
                          )}
                          {c.city && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" /> {c.city}
                              {c.state ? `, ${c.state}` : ""}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 font-medium text-foreground">
                            <FileText className="w-3.5 h-3.5 text-blue-500" /> {c._count?.evidence ?? 0} Evidence
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Scale className="w-3.5 h-3.5 text-amber-500" /> {c._count?.timelineEvents ?? 0} Events
                          </span>
                          {(c._count?.accessGrants ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <Users className="w-3.5 h-3.5" /> {c._count?.accessGrants} Advocate Shared
                            </span>
                          )}
                        </div>

                        <Link to={`/dashboard/cases/${c.id}${nextAction.tab ? `?tab=${nextAction.tab}` : ""}`}>
                          <Button variant="default" size="sm" className="h-8 text-xs font-semibold gap-1.5">
                            {nextAction.label} <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Rail: Upcoming Consultations, Action Items Queue, Recent Activity & Quick Launch */}
        <div className="xl:col-span-4 space-y-4">
          {/* Upcoming & Pending Consultations */}
          <Card className="border-border/80 bg-card">
            <CardHeader className="pb-3 pt-4 px-5 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-500" />
                Upcoming Consultations
              </CardTitle>
              <Badge variant="secondary" className="text-[10px]">
                {upcomingConsultations.length} active
              </Badge>
            </CardHeader>
            <CardContent className="px-5 pb-4 space-y-2.5">
              {consultationsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : upcomingConsultations.length === 0 ? (
                <div className="p-4 rounded-xl bg-muted/30 border border-border/50 text-center space-y-1">
                  <p className="text-xs font-medium text-foreground">No pending meetings</p>
                  <p className="text-[11px] text-muted-foreground">
                    Book a consultation from a matter&apos;s Advocates tab or the directory.
                  </p>
                </div>
              ) : (
                upcomingConsultations.slice(0, 4).map((c) => {
                  const displayDate = c.scheduledAt || c.preferredAt;
                  return (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl border border-border/70 bg-background/60 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground truncate">
                          {c.lawyer?.user?.fullName || "Advocate"}
                        </span>
                        <Badge
                          variant={c.status === "ACCEPTED" ? "success" : "warning"}
                          className="text-[10px] shrink-0"
                        >
                          {c.status === "ACCEPTED" ? "Confirmed" : "Pending"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          {c.mode === "ONLINE" ? <Video className="w-3 h-3 text-accent" /> : <MapPin className="w-3 h-3 text-accent" />}
                          {c.mode === "ONLINE" ? "Video Call" : "In-Person"}
                        </span>
                        {displayDate && (
                          <span className="tabular-nums">{formatDateTime(displayDate)}</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px]">
                        {c.caseId ? (
                          <Link
                            to={`/dashboard/cases/${c.caseId}?tab=advocates`}
                            className="font-mono text-primary hover:underline truncate"
                          >
                            {c.case?.caseNumber || "View Matter"}
                          </Link>
                        ) : (
                          <Link to="/lawyers" className="text-primary hover:underline">
                            Advocate Directory
                          </Link>
                        )}
                        {c.meetingLink && c.status === "ACCEPTED" && (
                          <a
                            href={c.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
                          >
                            Join <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Action Items Queue */}
          <Card className="border-border/80 bg-card">
            <CardHeader className="pb-3 pt-4 px-5 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-amber-500" />
                Action Queue
              </CardTitle>
              <Badge variant="secondary" className="text-[10px]">
                {stats?.pendingActionItems ?? 0} open
              </Badge>
            </CardHeader>
            <CardContent className="px-5 pb-4 space-y-2.5">
              {statsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : !stats?.urgentActionItems || stats.urgentActionItems.length === 0 ? (
                <div className="p-4 rounded-xl bg-muted/30 border border-border/50 text-center space-y-1">
                  <p className="text-xs font-medium text-foreground">All caught up</p>
                  <p className="text-[11px] text-muted-foreground">
                    Action items assigned by your advocate or legal checklist will appear here.
                  </p>
                </div>
              ) : (
                stats.urgentActionItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-border/70 bg-background/60 hover:border-primary/40 transition-colors flex items-start gap-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => toggleActionItemMutation.mutate({ caseId: item.case.id, itemId: item.id })}
                      disabled={toggleActionItemMutation.isPending}
                      className="mt-0.5 text-muted-foreground hover:text-emerald-500 transition-colors shrink-0"
                      title="Mark completed"
                    >
                      <Circle className="w-4 h-4" />
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-semibold text-foreground leading-snug">{item.title}</p>
                        {item.createdBy?.role === "LAWYER" ? (
                          <Badge variant="success" className="text-[9px] px-1.5 py-0">
                            Advocate
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                            Citizen
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                        <Link to={`/dashboard/cases/${item.case.id}?tab=collaboration`} className="font-mono text-primary hover:underline">
                          {item.case.caseNumber}
                        </Link>
                        {item.dueDate && <span>Due {formatDate(item.dueDate)}</span>}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Recent Activity Feed */}
          <Card className="border-border/80 bg-card">
            <CardHeader className="pb-3 pt-4 px-5">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-500" />
                Recent Matter Activity
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4 space-y-3">
              {statsLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : !stats?.recentActivity || stats.recentActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground">No case activity recorded yet.</p>
              ) : (
                stats.recentActivity.map((act) => (
                  <Link
                    key={act.id}
                    to={`/dashboard/cases/${act.case.id}`}
                    className="block pl-3 border-l-2 border-border hover:border-primary transition-colors space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-primary">{act.case.caseNumber}</span>
                      <span className="text-[10px] text-muted-foreground">{formatDateTime(act.createdAt)}</span>
                    </div>
                    <p className="text-xs font-medium text-foreground line-clamp-1">{act.note || `Moved to ${act.newStatus}`}</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Quick Category Launchpad */}
          {categories && categories.length > 0 && (
            <Card className="border-border/80 bg-card">
              <CardHeader className="pb-2 pt-4 px-5">
                <CardTitle className="text-sm font-bold">Quick Intake Templates</CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-4 flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <Link key={cat.id} to={`/dashboard/cases/new?category=${encodeURIComponent(cat.slug)}`}>
                    <Badge
                      variant="secondary"
                      className="text-[11px] hover:bg-primary hover:text-primary-foreground transition-colors cursor-pointer py-1 px-2.5"
                    >
                      + {cat.name}
                    </Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Edit Matter Details Modal */}
      <Dialog open={!!editingCase} onOpenChange={(open) => !open && setEditingCase(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Matter Details</DialogTitle>
            <DialogDescription className="text-xs">
              Update core metadata for <span className="font-mono font-semibold">{editingCase?.caseNumber}</span>.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
            {editError && (
              <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                {editError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Matter Title *</label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Urgency / Priority</label>
                <select
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs"
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value as any)}
                >
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Incident Date</label>
                <Input
                  type="date"
                  max={new Date().toISOString().split("T")[0]}
                  value={editIncidentDate}
                  onChange={(e) => setEditIncidentDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">State / UT</label>
                <select
                  aria-label="Edit State or UT"
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs"
                  value={editState}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setEditState(nextState);
                    setEditIsCustomCity(false);
                    const cities = INDIAN_STATE_CITIES[nextState] || [];
                    setEditCity(cities[0] || "");
                  }}
                >
                  <option value="">Select State / UT</option>
                  {INDIAN_STATES_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">City / Forum</label>
                <select
                  aria-label="Edit City"
                  disabled={!editState}
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs disabled:opacity-50"
                  value={
                    editIsCustomCity || (editState && editCity && !(INDIAN_STATE_CITIES[editState] || []).includes(editCity))
                      ? "__OTHER__"
                      : editCity
                  }
                  onChange={(e) => {
                    if (e.target.value === "__OTHER__") {
                      setEditIsCustomCity(true);
                      setEditCity("");
                    } else {
                      setEditIsCustomCity(false);
                      setEditCity(e.target.value);
                    }
                  }}
                >
                  {!editState ? (
                    <option value="">Select State first</option>
                  ) : (
                    <>
                      <option value="">Select City</option>
                      {(INDIAN_STATE_CITIES[editState] || []).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__OTHER__">Other (Enter City)</option>
                    </>
                  )}
                </select>
                {(editIsCustomCity || (editState && editCity && !(INDIAN_STATE_CITIES[editState] || []).includes(editCity))) && (
                  <Input
                    placeholder="Type your city or town..."
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="mt-1.5"
                    autoFocus
                  />
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Matter Overview</label>
              <Textarea rows={3} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingCase(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateCaseMutation.isPending}>
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deletingCase} onOpenChange={(open) => !open && setDeletingCase(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive">Delete Legal Matter?</DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-foreground">{deletingCase?.title}</span> ({deletingCase?.caseNumber})?
              This removes all uploaded evidence, timelines, and AI runs for this matter.
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs">
              {deleteError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeletingCase(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              isLoading={deleteCaseMutation.isPending}
              onClick={() => deletingCase && deleteCaseMutation.mutate(deletingCase.id)}
            >
              Delete Permanently
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
