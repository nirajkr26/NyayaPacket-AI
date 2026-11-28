import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  CheckCircle2,
  Ban,
  ChevronLeft,
  ChevronRight,
  Eye,
  Phone,
  Mail,
  Calendar,
  Briefcase,
  FolderOpen,
  Shield,
  MapPin,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "../../components/ui/Table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../../components/ui/Dialog";
import { formatDate, formatDateTime } from "../../lib/utils";

interface UserItem {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  profileImage?: string | null;
  role: "CITIZEN" | "LAWYER" | "ADMIN";
  isActive: boolean;
  createdAt: string;
  _count?: {
    cases: number;
    consultationRequests: number;
  };
}

interface UserProfileDetail extends UserItem {
  updatedAt: string;
  lawyerProfile?: {
    id: string;
    barCouncilNumber: string;
    stateBarCouncil: string;
    enrollmentYear: number;
    experienceYears: number;
    city: string;
    state: string;
    bio?: string | null;
    languages: string[];
    verificationStatus: string;
    isListed: boolean;
    isAvailable: boolean;
    practiceAreas?: Array<{ practiceArea: { id: string; name: string } }>;
  } | null;
  cases?: Array<{
    id: string;
    caseNumber: string;
    title: string;
    status: string;
    priority: string;
    createdAt: string;
  }>;
  auditLogs?: Array<{
    id: string;
    action: string;
    resourceType: string;
    resourceId: string;
    createdAt: string;
  }>;
  _count?: {
    cases: number;
    consultationRequests: number;
    grantsCreated: number;
    auditLogs: number;
  };
}

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [selectedUserForStatus, setSelectedUserForStatus] = useState<UserItem | null>(null);
  const [statusReason, setStatusReason] = useState("");

  const { data, isLoading, refetch } = useQuery<{ items: UserItem[]; pagination: any }>({
    queryKey: ["admin-users", search, roleFilter, activeFilter, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "20");
      if (search.trim()) params.set("search", search.trim());
      if (roleFilter !== "ALL") params.set("role", roleFilter);
      if (activeFilter !== "ALL") params.set("isActive", activeFilter);
      const res = await api.get<UserItem[]>(`/admin/users?${params.toString()}`);
      return { items: res.data || [], pagination: res.pagination };
    },
  });

  const { data: userDetail, isLoading: detailLoading } = useQuery<UserProfileDetail | null>({
    queryKey: ["admin-user-detail", viewingUserId],
    enabled: !!viewingUserId,
    queryFn: async () => {
      if (!viewingUserId) return null;
      const res = await api.get<UserProfileDetail>(`/admin/users/${viewingUserId}`);
      return res.data || null;
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async ({ userId, newStatus, reason }: { userId: string; newStatus: boolean; reason?: string }) => {
      const res = await api.patch(`/admin/users/${userId}/status`, {
        isActive: newStatus,
        reason,
      });
      return res.data;
    },
    onSuccess: () => {
      setSelectedUserForStatus(null);
      setStatusReason("");
      refetch();
      if (viewingUserId) {
        queryClient.invalidateQueries({ queryKey: ["admin-user-detail", viewingUserId] });
      }
      queryClient.invalidateQueries({ queryKey: ["admin-metrics"] });
    },
  });

  const users = data?.items || [];

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U";

  const selectClassName =
    "h-9 px-2.5 rounded-lg border border-input bg-card text-foreground text-xs shadow-2xs transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20";

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-foreground">
            User Accounts &amp; Access Management
          </h1>
          <p className="text-xs text-muted-foreground">
            Inspect citizen and advocate profiles, enforce role privileges, or suspend compromised accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            inputSize="sm"
            leftIcon={<Search />}
            placeholder="Search email or full name..."
            containerClassName="w-full sm:w-60"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Filter Users by Role"
            className={selectClassName}
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Roles</option>
            <option value="CITIZEN">Citizen</option>
            <option value="LAWYER">Advocate</option>
            <option value="ADMIN">Platform Admin</option>
          </select>
          <select
            aria-label="Filter Users by Status"
            className={selectClassName}
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Suspended Only</option>
          </select>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Registered</TableHead>
            <TableHead align="right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={5}>
                <div className="space-y-2 py-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              </TableCell>
            </TableRow>
          ) : users.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="py-10 text-center text-xs text-muted-foreground">
                No user accounts match your search filter.
              </TableCell>
            </TableRow>
          ) : (
            users.map((u) => (
              <TableRow
                key={u.id}
                clickable
                onClick={() => setViewingUserId(u.id)}
              >
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center text-[11px] font-bold text-secondary-foreground shrink-0 overflow-hidden">
                      {u.profileImage ? (
                        <img src={u.profileImage} alt={u.fullName} className="w-full h-full object-cover" />
                      ) : (
                        getInitials(u.fullName)
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">{u.fullName}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{u.email}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      u.role === "ADMIN" ? "destructive" : u.role === "LAWYER" ? "success" : "secondary"
                    }
                    size="sm"
                  >
                    {u.role}
                  </Badge>
                </TableCell>
                <TableCell>
                  {u.isActive ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Active
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-destructive font-semibold text-xs">
                      <Ban className="w-3.5 h-3.5" /> Suspended
                    </span>
                  )}
                </TableCell>
                <TableCell numeric className="text-muted-foreground text-xs">
                  {formatDate(u.createdAt)}
                </TableCell>
                <TableCell align="right">
                  <div
                    className="inline-flex items-center justify-end gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      variant="outline"
                      size="xs"
                      leftIcon={<Eye className="w-3 h-3" />}
                      onClick={() => setViewingUserId(u.id)}
                    >
                      View Profile
                    </Button>
                    {u.role !== "ADMIN" && (
                      <Button
                        variant={u.isActive ? "destructive-outline" : "default"}
                        size="xs"
                        onClick={() => setSelectedUserForStatus(u)}
                      >
                        {u.isActive ? "Suspend User" : "Reactivate"}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {data?.pagination && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="tabular-nums">
            Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} users)
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      {/* User Profile Inspector Modal */}
      <Dialog open={!!viewingUserId} onOpenChange={(o) => !o && setViewingUserId(null)}>
        <DialogContent size="lg" onClose={() => setViewingUserId(null)}>
          <DialogHeader>
            <DialogTitle>User Account Profile</DialogTitle>
            <DialogDescription>
              Read-only identity, chamber, and metadata overview (citizen evidence &amp; statements remain shielded).
            </DialogDescription>
          </DialogHeader>

          {detailLoading || !userDetail ? (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-4">
                <Skeleton variant="circular" className="w-16 h-16 shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-64" />
                </div>
              </div>
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <div className="space-y-5">
              {/* Identity Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-muted/30">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-secondary border border-border flex items-center justify-center text-lg font-extrabold text-secondary-foreground shrink-0 overflow-hidden">
                    {userDetail.profileImage ? (
                      <img
                        src={userDetail.profileImage}
                        alt={userDetail.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getInitials(userDetail.fullName)
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-base font-bold text-foreground">
                        {userDetail.fullName}
                      </h3>
                      <Badge
                        variant={
                          userDetail.role === "ADMIN"
                            ? "destructive"
                            : userDetail.role === "LAWYER"
                              ? "success"
                              : "secondary"
                        }
                        size="sm"
                      >
                        {userDetail.role}
                      </Badge>
                      <Badge variant={userDetail.isActive ? "success" : "destructive"} size="sm" dot>
                        {userDetail.isActive ? "Active" : "Suspended"}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5" /> {userDetail.email}
                      </span>
                      {userDetail.phone && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="w-3.5 h-3.5" /> {userDetail.phone}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {userDetail.role !== "ADMIN" && (
                  <Button
                    variant={userDetail.isActive ? "destructive-outline" : "default"}
                    size="sm"
                    onClick={() => setSelectedUserForStatus(userDetail)}
                  >
                    {userDetail.isActive ? "Suspend Account" : "Reactivate Account"}
                  </Button>
                )}
              </div>

              {/* Activity Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl border border-border bg-card">
                  <p className="text-[11px] font-semibold text-muted-foreground">Cases Owned</p>
                  <p className="font-heading text-xl font-extrabold text-foreground tabular-nums mt-0.5">
                    {userDetail._count?.cases ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <p className="text-[11px] font-semibold text-muted-foreground">Consultations</p>
                  <p className="font-heading text-xl font-extrabold text-foreground tabular-nums mt-0.5">
                    {userDetail._count?.consultationRequests ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <p className="text-[11px] font-semibold text-muted-foreground">Access Grants</p>
                  <p className="font-heading text-xl font-extrabold text-foreground tabular-nums mt-0.5">
                    {userDetail._count?.grantsCreated ?? 0}
                  </p>
                </div>
                <div className="p-3 rounded-xl border border-border bg-card">
                  <p className="text-[11px] font-semibold text-muted-foreground">Audit Events</p>
                  <p className="font-heading text-xl font-extrabold text-foreground tabular-nums mt-0.5">
                    {userDetail._count?.auditLogs ?? 0}
                  </p>
                </div>
              </div>

              {/* Advocate Profile Section (if LAWYER) */}
              {userDetail.lawyerProfile && (
                <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-emerald-500" /> Advocate Bar Profile
                    </h4>
                    <Badge
                      variant={
                        userDetail.lawyerProfile.verificationStatus === "APPROVED"
                          ? "success"
                          : userDetail.lawyerProfile.verificationStatus === "REJECTED"
                            ? "destructive"
                            : "warning"
                      }
                      size="sm"
                      dot
                    >
                      {userDetail.lawyerProfile.verificationStatus}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <span className="text-muted-foreground">Bar Roll #: </span>
                      <strong className="font-mono text-foreground">{userDetail.lawyerProfile.barCouncilNumber}</strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground">State Bar: </span>
                      <strong className="text-foreground">{userDetail.lawyerProfile.stateBarCouncil}</strong>
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-accent" />
                      <span>
                        {userDetail.lawyerProfile.city}, {userDetail.lawyerProfile.state}
                      </span>
                    </div>
                    <div className="tabular-nums">
                      <span className="text-muted-foreground">Experience: </span>
                      <strong className="text-foreground">
                        {userDetail.lawyerProfile.experienceYears} yrs (Enrolled {userDetail.lawyerProfile.enrollmentYear})
                      </strong>
                    </div>
                  </div>
                  {userDetail.lawyerProfile.bio && (
                    <p className="text-xs text-muted-foreground leading-relaxed border-t border-border/60 pt-2">
                      {userDetail.lawyerProfile.bio}
                    </p>
                  )}
                </div>
              )}

              {/* Recent Case Metadata */}
              {userDetail.cases && userDetail.cases.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5" /> Recent Cases (Metadata Only)
                  </h4>
                  <div className="divide-y divide-border/70 rounded-xl border border-border bg-card">
                    {userDetail.cases.map((c) => (
                      <div key={c.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] text-muted-foreground mr-2">
                            {c.caseNumber}
                          </span>
                          <span className="font-semibold text-foreground truncate">{c.title}</span>
                        </div>
                        <Badge variant="outline" size="sm" className="shrink-0">
                          {c.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground border-t border-border/70 pt-3 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Registered: {formatDateTime(userDetail.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" /> Last Updated: {formatDateTime(userDetail.updatedAt)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="default" size="sm" onClick={() => setViewingUserId(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend / Reactivate Confirmation Modal */}
      <Dialog open={!!selectedUserForStatus} onOpenChange={() => setSelectedUserForStatus(null)}>
        <DialogContent size="sm" onClose={() => setSelectedUserForStatus(null)}>
          <DialogHeader>
            <DialogTitle>
              {selectedUserForStatus?.isActive ? "Suspend User Account" : "Reactivate User Account"}
            </DialogTitle>
            <DialogDescription>
              Modify security access standing for <strong>{selectedUserForStatus?.fullName}</strong> (
              {selectedUserForStatus?.email}).
            </DialogDescription>
          </DialogHeader>

          <Input
            label="Audit Reason / Regulatory Note"
            placeholder="e.g. Terms violation, compromised credentials, or verification update"
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
          />

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setSelectedUserForStatus(null)}>
              Cancel
            </Button>
            <Button
              variant={selectedUserForStatus?.isActive ? "destructive" : "default"}
              size="sm"
              onClick={() => {
                if (selectedUserForStatus) {
                  toggleStatusMutation.mutate({
                    userId: selectedUserForStatus.id,
                    newStatus: !selectedUserForStatus.isActive,
                    reason: statusReason.trim() || undefined,
                  });
                }
              }}
              isLoading={toggleStatusMutation.isPending}
            >
              {selectedUserForStatus?.isActive ? "Confirm Suspension" : "Confirm Reactivation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
