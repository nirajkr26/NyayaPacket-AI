import { Link } from "react-router-dom";
import { Scale, FolderLock, PlusCircle, Users, ShieldCheck, UserCog } from "lucide-react";
import { PortalShell } from "../layout/PortalShell";
import { Button } from "../ui/Button";

export function CitizenLayout() {
  return (
    <PortalShell
      portalName="Citizen Portal"
      brandIcon={Scale}
      brandAccentClass="bg-primary text-primary-foreground"
      navGroupLabel="Matter Workspace"
      navItems={[
        { label: "My Legal Matters", path: "/dashboard", icon: FolderLock, exact: true },
        { label: "New Case Intake", path: "/dashboard/cases/new", icon: PlusCircle },
        { label: "Advocate Directory", path: "/lawyers", icon: Users },
        { label: "Profile & Settings", path: "/dashboard/profile", icon: UserCog },
      ]}
      shieldTitle="DPDP Zero-Trust Vault"
      shieldDescription="Your evidence and statements stay isolated until you issue a scoped Access Grant."
      shieldIcon={ShieldCheck}
      shieldToneClass="bg-emerald-500/5 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
      breadcrumbBase={{ label: "Citizen Portal", path: "/dashboard" }}
      topRightBadge={
        <Link to="/dashboard/cases/new" className="hidden sm:inline-flex">
          <Button variant="default" size="sm" leftIcon={<PlusCircle className="w-3.5 h-3.5" />}>
            Start New Case
          </Button>
        </Link>
      }
    />
  );
}
