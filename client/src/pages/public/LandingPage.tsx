import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import {
  Scale,
  FileCheck,
  ShieldCheck,
  BrainCircuit,
  ArrowRight,
  UploadCloud,
  CheckCircle2,
  Search,
  Lock,
  Building2,
  Briefcase,
  HelpCircle,
  ChevronDown,
  FileText,
} from "lucide-react";

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const getPortalPath = () => {
    if (!user) return "/register";
    if (user.role === "ADMIN") return "/admin/dashboard";
    if (user.role === "LAWYER") return "/lawyer/dashboard";
    return "/dashboard";
  };

  const categories = [
    {
      title: "Consumer Protection",
      slug: "consumer-complaints",
      desc: "Defective goods, e-commerce refunds, service deficiency, and builder delays under CPA 2019.",
      tag: "Consumer Forum",
    },
    {
      title: "Tenancy & Rental Disputes",
      slug: "tenant-landlord-disputes",
      desc: "Security deposit withholding, illegal eviction notices, maintenance disputes, and lease defaults.",
      tag: "Rent Authority",
    },
    {
      title: "Employment & Salary Arrears",
      slug: "unpaid-wages",
      desc: "Unpaid salary dues, wrongful termination, gratuity withholding, and relieving letter denial.",
      tag: "Labour Court",
    },
    {
      title: "Cyber Fraud & Digital Theft",
      slug: "cyber-fraud-disputes",
      desc: "UPI phishing, unauthorized bank debits, credit card skimming, and identity theft reports.",
      tag: "Cyber Cell",
    },
    {
      title: "Family & Maintenance",
      slug: "family-matrimonial-disputes",
      desc: "Maintenance claims, domestic protection, mutual settlement chronology, and custody records.",
      tag: "Family Court",
    },
    {
      title: "Commercial Debt Recovery",
      slug: "financial-cheque-bounce",
      desc: "Dishonoured cheques (NI Act Sec 138), unpaid vendor invoices, and Order 37 summary suits.",
      tag: "Civil Court",
    },
  ];

  const steps = [
    {
      num: "01",
      title: "Guided AI Intake",
      desc: "Narrate your dispute in English or Hindi via text or voice. The assistant surfaces missing dates, parties, and damages.",
      icon: BrainCircuit,
    },
    {
      num: "02",
      title: "Cryptographic Vault",
      desc: "Upload receipts, WhatsApp screenshots, contracts, and audio notes. Each exhibit is SHA-256 hashed and OCR-indexed.",
      icon: UploadCloud,
    },
    {
      num: "03",
      title: "Fact Certification",
      desc: "Verify the AI-extracted chronological timeline against your exhibits, correct any dates, and sign off on your statement.",
      icon: CheckCircle2,
    },
    {
      num: "04",
      title: "Court-Ready Dossier",
      desc: "Compile a tamper-evident PDF packet with statutory citations, evidence manifest, and scoped advocate access grants.",
      icon: FileCheck,
    },
  ];

  const faqs = [
    {
      q: "Is NyayaPacket AI giving me legal advice?",
      a: "No. NyayaPacket AI is an objective factual organization and document indexing utility. It extracts dates, summarizes statements, maps potential statutory sections for reference, and verifies file hashes. Formal legal advice and court representation are provided exclusively by Bar Council of India enrolled advocates whom you consult.",
    },
    {
      q: "Who has access to my documents and evidence files?",
      a: "Only you. We enforce zero-trust multi-tenant isolation. No advocate can view your case until you explicitly send them a consultation request and issue an Access Grant. You can revoke access at any second with a single click. Even platform administrators are blocked from viewing your legal evidence binaries.",
    },
    {
      q: "What is a Tamper-Evident SHA-256 Hash?",
      a: "Every generated PDF Case Packet and evidence upload is stamped with a unique cryptographic SHA-256 fingerprint. This guarantees that neither party can alter the dossier without invalidating the cryptographic checksum.",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* Editorial Hero Section */}
      <section className="relative border-b border-border bg-card bg-legal-grid">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Scale className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Engineered for the Indian Legal &amp; Judicial Ecosystem</span>
              </div>

              <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-foreground leading-[1.08]">
                Turn scattered evidence into{" "}
                <span className="italic text-amber-700 dark:text-amber-400">court-ready dossiers.</span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
                NyayaPacket AI transforms personal narratives, receipts, WhatsApp screenshots, and audio notes into structured, source-linked legal case packets ready for Bar Council verified advocates.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link to={getPortalPath()}>
                  <Button size="lg" className="w-full sm:w-auto font-bold px-7 h-12">
                    {isAuthenticated ? "Open Portal Workspace" : "Start Case Intake Free"}
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </Link>
                <Link to="/lawyers">
                  <Button size="lg" variant="outline" className="w-full sm:w-auto font-semibold px-6 h-12">
                    <Search className="h-4 w-4 mr-1.5 text-amber-600 dark:text-amber-400" />
                    Find Verified Advocate
                  </Button>
                </Link>
              </div>

              {/* Three Trust Pillars */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-border">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-foreground">DPDP Zero-Trust</p>
                    <p className="text-[11px] text-muted-foreground">Strict citizen isolation</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-foreground">SHA-256 Sealed</p>
                    <p className="text-[11px] text-muted-foreground">Tamper-evident PDFs</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Scale className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-foreground">BCI Accredited</p>
                    <p className="text-[11px] text-muted-foreground">Verified Bar advocates</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Dossier Artifact Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-border bg-background p-5 sm:p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded tabular-nums">
                      NP-2026-0418
                    </span>
                    <Badge variant="success">Dossier v2.0</Badge>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">CPA 2019</span>
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Compiled Matter Brief
                  </p>
                  <h3 className="font-heading text-base font-bold text-foreground mt-0.5">
                    Defective Laptop &amp; Unlawful Warranty Denial
                  </h3>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="p-2.5 rounded-lg border border-border bg-card flex items-center justify-between">
                    <span className="font-medium text-foreground flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      14 Oct 2026 — Invoice &amp; Delivery Confirmed
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground">Exh. A</span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-border bg-card flex items-center justify-between">
                    <span className="font-medium text-foreground flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      24 Oct 2026 — Written Warranty Refusal
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground">Exh. B</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-muted/50 border border-border space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Mapped Statutory Provision
                  </p>
                  <p className="text-xs font-semibold text-foreground">
                    Consumer Protection Act, 2019 — Sec 2(11) &amp; Sec 35
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border text-[10px] font-mono text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <FileText className="w-3 h-3 text-amber-600" /> SHA-256: 4783aebd...17a8a
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">VERIFIED</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Stage Workflow Section */}
      <section id="features" className="py-20 border-b border-border bg-background">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              The NyayaPacket Workflow
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-foreground">
              From unstructured facts to a court-ready dossier.
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              Four structured milestones ensure every claim is backed by verifiable exhibits and certified by you.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="p-6 rounded-xl border border-border bg-card flex flex-col justify-between space-y-4 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-muted-foreground">{step.num}</span>
                    <div className="p-2 rounded-lg bg-muted text-foreground">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-base font-bold text-foreground">{step.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dispute Categories Grid */}
      <section className="py-20 border-b border-border bg-card/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">Dispute Archetypes</p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-foreground">
              Structured templates for common Indian disputes.
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground">
              Each domain configures targeted intake questioning and applicable Indian statutory frameworks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                to={
                  isAuthenticated && user?.role === "CITIZEN"
                    ? `/dashboard/cases/new?category=${cat.slug}`
                    : `/register?category=${cat.slug}`
                }
                className="p-6 rounded-xl border border-border bg-card hover:border-primary/50 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {cat.tag}
                    </Badge>
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <h3 className="font-heading text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{cat.desc}</p>
                </div>
                <div className="pt-4 mt-4 border-t border-border/60 flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-400">
                  <span>Initiate Matter</span>
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Advocate Network CTA */}
      <section className="py-16 bg-slate-950 text-slate-50 border-b border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 border border-amber-500/30">
              <Briefcase className="h-3.5 w-3.5" /> For Practicing Advocates
            </div>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-semibold text-white">
              Spend time on legal strategy, not sifting paperwork.
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Join NyayaPacket AI&apos;s Bar Council verified directory. Receive structured executive case packets with source-linked timelines, tamper hashes, and direct client consultations.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
            <Link to="/register?role=LAWYER">
              <Button size="lg" variant="accent" className="w-full sm:w-auto font-bold">
                Register as Advocate
              </Button>
            </Link>
            <Link to="/lawyers">
              <Button size="lg" variant="outline" className="w-full sm:w-auto bg-transparent text-white border-slate-700 hover:bg-slate-800">
                View Directory
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section id="faq" className="py-20 bg-background">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12 space-y-2">
            <HelpCircle className="h-6 w-6 text-amber-600 dark:text-amber-400 mx-auto" />
            <h2 className="font-serif-display text-3xl font-semibold text-foreground">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="rounded-xl border border-border bg-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full p-5 flex items-center justify-between text-left gap-4"
                  >
                    <h3 className="font-heading text-sm sm:text-base font-bold text-foreground">{faq.q}</h3>
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/60 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
