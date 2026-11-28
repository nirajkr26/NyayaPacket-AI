import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, Eye, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardContent } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/Dialog";
import { formatDateTime } from "../../lib/utils";

interface AuditLogItem {
  id: string;
  actorId: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: any;
  createdAt: string;
  actor?: {
    id: string;
    fullName: string;
    email: string;
    role: string;
  } | null;
}

export function AdminAuditLogsPage() {
  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [inspectingLog, setInspectingLog] = useState<AuditLogItem | null>(null);

  const { data, isLoading, refetch } = useQuery<{ items: AuditLogItem[]; pagination: any }>({
    queryKey: ["admin-audit-logs", actionFilter, resourceFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "30");
      if (actionFilter.trim()) params.set("action", actionFilter.trim());
      if (resourceFilter !== "ALL") params.set("resourceType", resourceFilter);
      const res = await api.get<AuditLogItem[]>(`/admin/audit-logs?${params.toString()}`);
      return { items: res.data || [], pagination: res.pagination };
    },
  });

  const logs = data?.items || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground">Immutable Security Audit Trail</h1>
          <p className="text-xs text-muted-foreground">
            Cryptographic event log of case creations, evidence uploads, access grants, and admin actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Exact Action (e.g. CASE_CREATED)..."
            className="h-9 w-52 text-xs font-mono"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Filter by Resource Type"
            className="h-9 px-2.5 rounded-lg border border-input bg-background text-foreground text-xs"
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Resources</option>
            <option value="CASE">CASE</option>
            <option value="EVIDENCE">EVIDENCE</option>
            <option value="AccessGrant">AccessGrant</option>
            <option value="LawyerProfile">LawyerProfile</option>
            <option value="User">User</option>
          </select>
          <Button variant="ghost" size="sm" onClick={() => refetch()} className="h-9 text-xs gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
        </div>
      </div>

      <Card className="border-border bg-card overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/40 border-b border-border text-muted-foreground uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-5 py-3.5">Timestamp</th>
                  <th className="px-4 py-3.5">Actor</th>
                  <th className="px-4 py-3.5">Action Event</th>
                  <th className="px-4 py-3.5">Resource</th>
                  <th className="px-5 py-3.5 text-right">Metadata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      Loading audit logs...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      No matching audit events found.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-muted/20 transition-colors font-mono text-[11px]">
                      <td className="px-5 py-3 text-muted-foreground whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-sans">
                        <span className="font-semibold text-foreground">{log.actor?.fullName || log.actorId}</span>
                        <span className="block text-[10px] text-muted-foreground font-mono">{log.actor?.email}</span>
                      </td>
                      <td className="px-4 py-3 font-sans">
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {log.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-sans text-muted-foreground">
                        <span>{log.resourceType}</span>
                        {log.resourceId && (
                          <span className="block text-[10px] font-mono truncate max-w-[180px] opacity-70">
                            {log.resourceId}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {log.metadata ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-[11px] gap-1 font-sans"
                            onClick={() => setInspectingLog(log)}
                          >
                            <Eye className="w-3 h-3" /> Inspect
                          </Button>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} events)
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={!!inspectingLog} onOpenChange={(o) => !o && setInspectingLog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm">{inspectingLog?.action}</DialogTitle>
            <DialogDescription className="text-xs">
              {inspectingLog?.resourceType} • {inspectingLog ? formatDateTime(inspectingLog.createdAt) : ""}
            </DialogDescription>
          </DialogHeader>
          <pre className="p-4 rounded-xl bg-muted/50 border border-border text-[11px] font-mono overflow-x-auto max-h-80">
            {JSON.stringify(inspectingLog?.metadata, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
