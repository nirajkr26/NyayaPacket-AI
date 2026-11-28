import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock, RefreshCw, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardContent } from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { formatDate } from "../../lib/utils";

interface AdminCaseItem {
  id: string;
  caseNumber: string;
  title: string;
  status: string;
  priority: string;
  createdAt: string;
  category?: { name: string };
  owner?: { fullName: string; email: string };
  _count?: {
    evidence: number;
    packets: number;
    consultationRequests: number;
  };
}

export function AdminCasesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const { data, isLoading, refetch } = useQuery<{ items: AdminCaseItem[]; pagination: any }>({
    queryKey: ["admin-cases-metadata", search, statusFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "20");
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const res = await api.get<AdminCaseItem[]>(`/admin/cases?${params.toString()}`);
      return { items: res.data || [], pagination: res.pagination };
    },
  });

  const cases = data?.items || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            <strong>Zero-Knowledge Administrative Registry:</strong> Platform administrators can monitor lifecycle milestones only. Raw evidentiary files, PDFs, and client statements are strictly shielded.
          </span>
        </div>
        <Button variant="ghost" size="sm" onClick={() => refetch()} className="h-7 text-xs text-destructive shrink-0">
          <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground">Case Metadata Registry</h1>
          <p className="text-xs text-muted-foreground">
            Platform-wide inventory of registered dispute records ({pagination?.total ?? cases.length} total).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-56">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search case # or title..."
              className="pl-8 text-xs h-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            aria-label="Filter Cases by Status"
            className="h-9 px-2.5 rounded-lg border border-input bg-background text-foreground text-xs"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="NEW_CASE">New Intake</option>
            <option value="INTERVIEW_IN_PROGRESS">Interview</option>
            <option value="EVIDENCE_COLLECTION">Evidence</option>
            <option value="CITIZEN_VERIFICATION">Verification</option>
            <option value="READY_FOR_LAWYER">Packet Ready</option>
            <option value="ACTION_PLAN_ACTIVE">Action Plan</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      <Card className="border-border bg-card overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/40 border-b border-border text-muted-foreground uppercase text-[10px] font-bold">
                <tr>
                  <th className="px-5 py-3.5">Case #</th>
                  <th className="px-4 py-3.5">Matter & Citizen</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Assets</th>
                  <th className="px-5 py-3.5 text-right">Initiated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      Loading case registry...
                    </td>
                  </tr>
                ) : cases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      No matching dispute records found.
                    </td>
                  </tr>
                ) : (
                  cases.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-5 py-3.5 font-mono font-bold text-primary whitespace-nowrap">{c.caseNumber}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-foreground truncate max-w-xs">{c.title}</div>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                          <Badge variant="outline" className="text-[9px]">
                            {c.category?.name || "Dispute"}
                          </Badge>
                          {c.owner && <span>{c.owner.fullName}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {c.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground text-[11px] whitespace-nowrap">
                        <span>{c._count?.evidence ?? 0} Evidence</span> •{" "}
                        <span>{c._count?.packets ?? 0} Packets</span>
                      </td>
                      <td className="px-5 py-3.5 text-right text-muted-foreground whitespace-nowrap">
                        {formatDate(c.createdAt)}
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
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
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
    </div>
  );
}
