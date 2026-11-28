import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Users,
  FolderLock,
  Layers,
  Award,
  Clock,
  RefreshCw,
  ArrowRight,
  Activity,
  History,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Skeleton } from "../../components/ui/Skeleton";
import { formatDateTime } from "../../lib/utils";

interface AdminMetrics {
  users: {
    total: number;
    citizens: number;
    lawyers: number;
    admins: number;
    active: number;
    suspended: number;
  };
  cases: {
    total: number;
    byStatus: Record<string, number>;
  };
  consultations: {
    total: number;
    byStatus: Record<string, number>;
  };
  packets: {
    total: number;
  };
  lawyerVerifications: Record<string, number>;
}

export function AdminDashboard() {
  const {
    data: metrics,
    isLoading,
    refetch: refetchMetrics,
    isFetching,
  } = useQuery<AdminMetrics>({
    queryKey: ["admin-metrics"],
    queryFn: async () => {
      const res = await api.get<AdminMetrics>("/admin/dashboard/metrics");
      return res.data!;
    },
    refetchInterval: 15000,
  });

  const { data: pendingQueue } = useQuery<any[]>({
    queryKey: ["admin-dashboard-pending-lawyers"],
    queryFn: async () => {
      const res = await api.get<any[]>("/admin/lawyers?status=PENDING");
      return res.data || [];
    },
    refetchInterval: 15000,
  });

  const { data: recentLogs } = useQuery<any[]>({
    queryKey: ["admin-dashboard-recent-logs"],
    queryFn: async () => {
      const res = await api.get<any[]>("/admin/audit-logs?limit=5");
      return res.data || [];
    },
    refetchInterval: 15000,
  });

  const { data: queues } = useQuery<any>({
    queryKey: ["admin-dashboard-queues"],
    queryFn: async () => {
      const res = await api.get<any>("/admin/queues/status");
      return res.data || {};
    },
    refetchInterval: 15000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const pendingLawyers = metrics?.lawyerVerifications?.PENDING || 0;
  const approvedLawyers = metrics?.lawyerVerifications?.APPROVED || 0;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-card border border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
              Platform Operations & Governance
            </h1>
            <Badge variant="destructive" className="text-[10px]">
              Live Telemetry
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Real-time database, queue, and Bar Council accreditation metrics across NyayaPacket AI.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchMetrics()}
            className="gap-1.5 text-xs"
            disabled={isFetching}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          {pendingLawyers > 0 && (
            <Link to="/admin/lawyers">
              <Button variant="default" size="sm" className="gap-2 font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <Clock className="w-4 h-4" /> Review {pendingLawyers} Pending Advocates
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Core Live KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border bg-card border-t-2 border-t-blue-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Registered Users</CardTitle>
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
              <Users className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-foreground">{metrics?.users?.total ?? 0}</div>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-1">
              <span>{metrics?.users?.citizens ?? 0} Citizens</span>
              <span>•</span>
              <span>{metrics?.users?.lawyers ?? 0} Advocates</span>
              {(metrics?.users?.suspended ?? 0) > 0 && (
                <>
                  <span>•</span>
                  <span className="text-destructive">{metrics?.users?.suspended} Suspended</span>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card border-t-2 border-t-purple-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Cases</CardTitle>
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
              <FolderLock className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-purple-500">{metrics?.cases?.total ?? 0}</div>
            <p className="text-[11px] text-muted-foreground mt-1">Live dispute ledgers in PostgreSQL</p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card border-t-2 border-t-emerald-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Court Dossiers</CardTitle>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
              <Layers className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-emerald-500">{metrics?.packets?.total ?? 0}</div>
            <p className="text-[11px] text-muted-foreground mt-1">SHA-256 sealed PDFs compiled</p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card border-t-2 border-t-amber-500">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Advocates Pipeline</CardTitle>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
              <Award className="w-4 h-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-black text-foreground">{approvedLawyers}</div>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-1">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{approvedLawyers} Verified</span>
              <span>•</span>
              <span className="text-amber-600 dark:text-amber-400 font-semibold">{pendingLawyers} Pending</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Pending Advocates & Recent Audit Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border bg-card">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                Pending Advocate Verifications
              </CardTitle>
              <CardDescription className="text-xs">Live applicants awaiting Bar Council review</CardDescription>
            </div>
            <Link to="/admin/lawyers">
              <Button variant="ghost" size="sm" className="text-xs gap-1">
                Open Queue <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {!pendingQueue || pendingQueue.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No pending advocate applications right now.</p>
            ) : (
              pendingQueue.slice(0, 5).map((lawyer) => (
                <Link
                  key={lawyer.id}
                  to="/admin/lawyers"
                  className="p-3 rounded-xl border border-border bg-muted/20 hover:border-primary/40 transition-colors flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-foreground">{lawyer.user?.fullName}</p>
                    <p className="text-[11px] text-muted-foreground font-mono">
                      {lawyer.barCouncilNumber} • {lawyer.stateBarCouncil}
                    </p>
                  </div>
                  <Badge variant="warning" className="text-[10px]">
                    {lawyer.verificationDocuments?.length || 0} docs
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-blue-500" />
                Recent Security Audit Events
              </CardTitle>
              <CardDescription className="text-xs">Latest immutable system actions</CardDescription>
            </div>
            <Link to="/admin/audit-logs">
              <Button variant="ghost" size="sm" className="text-xs gap-1">
                Full Trail <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {!recentLogs || recentLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No audit events recorded yet.</p>
            ) : (
              recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl border border-border/70 bg-muted/20 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {log.action}
                    </Badge>
                    <p className="text-[11px] text-muted-foreground truncate mt-1">
                      {log.actor?.fullName || log.actorId} • {log.resourceType}
                    </p>
                  </div>
                  <span className="text-[10px] text-muted-foreground shrink-0">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Case Lifecycle, Consultations & Queue Health */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-foreground">Cases Lifecycle Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {metrics?.cases?.byStatus && Object.keys(metrics.cases.byStatus).length > 0 ? (
              Object.entries(metrics.cases.byStatus).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 text-xs">
                  <span className="font-semibold text-foreground">{status}</span>
                  <Badge variant="secondary" className="font-mono">
                    {count}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">No cases created yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-foreground">Consultations Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {metrics?.consultations?.byStatus && Object.keys(metrics.consultations.byStatus).length > 0 ? (
              Object.entries(metrics.consultations.byStatus).map(([status, count]) => (
                <div key={status} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 text-xs">
                  <span className="font-semibold text-foreground">{status}</span>
                  <Badge variant="secondary" className="font-mono">
                    {count}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">No consultations recorded yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-500" />
              BullMQ Workers
            </CardTitle>
            <Link to="/admin/queues" className="text-[11px] text-primary hover:underline">
              Details
            </Link>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {[
              { label: "Evidence OCR", data: queues?.evidenceQueue },
              { label: "AI Analysis", data: queues?.aiAnalysisQueue },
              { label: "PDF Dossier", data: queues?.pdfQueue },
            ].map((q) => (
              <div key={q.label} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                <span className="font-semibold">{q.label}</span>
                <div className="flex items-center gap-1.5 font-mono text-[10px]">
                  <Badge variant="outline">{q.data?.active ?? 0} active</Badge>
                  <Badge variant="secondary">{q.data?.completed ?? 0} done</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
