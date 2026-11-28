import { ShieldAlert, BarChart3, Award, Users, FolderLock, Tags, Activity, History, Lock } from "lucide-react";
import { PortalShell } from "../layout/PortalShell";
import { Badge } from "../ui/Badge";

export function AdminLayout() {
  return (
    <PortalShell
      portalName="Platform Admin"
      brandIcon={ShieldAlert}
      brandAccentClass="bg-destructive text-destructive-foreground"
      navGroupLabel="Governance & Audit"
      navItems={[
        { label: "Platform KPIs", path: "/admin/dashboard", icon: BarChart3, exact: true },
        { label: "Advocate Verification", path: "/admin/lawyers", icon: Award },
        { label: "User Accounts", path: "/admin/users", icon: Users },
        { label: "Case Monitoring", path: "/admin/cases", icon: FolderLock },
        { label: "Categories & Taxonomy", path: "/admin/taxonomy", icon: Tags },
        { label: "Queue Engine", path: "/admin/queues", icon: Activity },
        { label: "System Audit Logs", path: "/admin/audit-logs", icon: History },
      ]}
      shieldTitle="Admin Privacy Guard"
      shieldDescription="Admins monitor metadata only. Citizen evidence binaries & statements remain shielded."
      shieldIcon={Lock}
      shieldToneClass="bg-destructive/5 border-destructive/20 text-destructive"
      breadcrumbBase={{ label: "System Governance", path: "/admin/dashboard" }}
      topRightBadge={
        <Badge variant="destructive" size="lg" dot dotPulse>
          Root Audit Mode
        </Badge>
      }
    />
  );
}
