import { Scale, ShieldCheck, HeartHandshake, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../ui/Badge";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card text-muted-foreground">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand Column */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-accent shadow-xs">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-heading text-lg font-bold tracking-tight text-foreground">
                  NyayaPacket
                </span>
                <Badge variant="warning" size="sm" className="uppercase font-extrabold">
                  AI
                </Badge>
              </div>
            </div>
            <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
              Empowering Indian citizens with verifiable, source-linked case dossiers.
              Turning messy personal narratives into structured facts, evidence timelines,
              and lawyer-ready legal packets under the Indian legal framework.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
                Anti-IDOR Zero Trust
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
                SHA-256 Tamper Evident
              </span>
              <span className="inline-flex items-center gap-1.5">
                <HeartHandshake className="h-4 w-4 text-blue-500 shrink-0" aria-hidden="true" />
                Bar Verified Advocates
              </span>
            </div>
          </div>

          {/* Dispute Categories */}
          <div>
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-foreground mb-4">
              Dispute Categories
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/dashboard/cases/new" className="hover:text-foreground transition-colors">
                  Consumer Protection Disputes
                </Link>
              </li>
              <li>
                <Link to="/dashboard/cases/new" className="hover:text-foreground transition-colors">
                  Tenancy & Rental Recovery
                </Link>
              </li>
              <li>
                <Link to="/dashboard/cases/new" className="hover:text-foreground transition-colors">
                  Employment & Salary Arrears
                </Link>
              </li>
              <li>
                <Link to="/dashboard/cases/new" className="hover:text-foreground transition-colors">
                  Cyber Fraud & Unauthorized Transactions
                </Link>
              </li>
            </ul>
          </div>

          {/* Platform Links */}
          <div>
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-foreground mb-4">
              Advocates & Legal Aid
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/lawyers" className="hover:text-foreground transition-colors">
                  Advocate Directory
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-foreground transition-colors">
                  Advocate Onboarding
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-foreground transition-colors">
                  Citizen Portal Login
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Statutory Legal Disclaimer Banner */}
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-4 text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
          <p className="font-semibold mb-1 flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-accent shrink-0" aria-hidden="true" />
            Statutory Legal Notice & Disclaimer
          </p>
          NyayaPacket AI is an algorithmic case organization, chronology compilation, and document dossier preparation utility. NyayaPacket AI does not provide formal legal representation, solicit legal cases, or dispense judicial advice. Case packets compiled by citizens are meant solely for presentation to an advocate duly enrolled with the Bar Council of India under the Advocates Act, 1961.
        </div>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground border-t border-border/70 pt-6">
          <p>© {new Date().getFullYear()} NyayaPacket AI. Engineered for Indian Justice Ecosystem.</p>
          <div className="flex flex-wrap items-center gap-4">
            <span>DPDP Act Compliant</span>
            <span>Zero-Trust Isolation</span>
            <span>SHA-256 Verified</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
