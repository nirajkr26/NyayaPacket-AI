import { Link } from "react-router-dom";
import { Scale, Briefcase, Award, Users, ShieldCheck } from "lucide-react";
import { PortalShell } from "../layout/PortalShell";
import { Badge } from "../ui/Badge";

export function LawyerLayout() {
  return (
    <PortalShell
      portalName="Advocate Chambers"
      brandIcon={Scale}
      brandAccentClass="bg-emerald-600 text-white"
      navGroupLabel="Legal Practice"
      navItems={[
        { label: "Chambers Dashboard", path: "/lawyer/dashboard", icon: Briefcase, exact: true },
        { label: "Bar Verification & Profile", path: "/lawyer/onboarding", icon: Award },
        { label: "Public Directory", path: "/lawyers", icon: Users },
      ]}
      shieldTitle="Privileged Chambers"
      shieldDescription="Private lawyer notes remain encrypted and hidden from citizens & administrators."
      shieldIcon={ShieldCheck}
      shieldToneClass="bg-emerald-500/5 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
      breadcrumbBase={{ label: "Advocate Chambers", path: "/lawyer/dashboard" }}
      topRightBadge={
        <Link to="/lawyer/onboarding" className="hidden sm:inline-flex">
          <Badge variant="success" className="text-[11px] py-1 px-2.5 cursor-pointer">
            Bar Portal
          </Badge>
        </Link>
      }
    />
  );
}
