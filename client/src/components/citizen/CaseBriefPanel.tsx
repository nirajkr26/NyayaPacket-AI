import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Scale,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  FileText,
  ArrowRight,
  ShieldAlert,
  ListChecks,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Skeleton, SkeletonText } from "../ui/Skeleton";
import { formatDateTime } from "../../lib/utils";

interface StatutoryProvision {
  act: string;
  section: string;
  applicabilityNote?: string;
}

interface CaseSummaryOutput {
  summary: string;
  keyIssues: string[];
  reliefSought: string | string[];
  strengths: string[];
  weaknesses: string[];
  missingInformation: string[];
  statutoryProvisions?: StatutoryProvision[];
  sourceCitations?: Array<{
    sourceId: string;
    sourceType: "EVIDENCE" | "STATEMENT";
    note?: string;
  }>;
}

interface AiRun {
  id: string;
  type: string;
  provider: string;
  model: string;
  status: string;
  createdAt: string;
  completedAt?: string | null;
  errorMessage?: string | null;
  normalizedOutput?: CaseSummaryOutput | null;
  sources?: Array<{
    id: string;
    relevanceNote?: string | null;
    evidence?: { id: string; originalName: string; description?: string | null } | null;
    statement?: { id: string; type: string } | null;
  }>;
}

export function CaseBriefPanel({
  caseId,
  onNavigateTab,
}: {
  caseId: string;
  onNavigateTab: (tab: string) => void;
}) {
  const queryClient = useQueryClient();

  const { data: runs, isLoading } = useQuery<AiRun[]>({
    queryKey: ["ai-runs", caseId],
    queryFn: async () => {
      const res = await api.get<AiRun[]>(`/cases/${caseId}/ai/runs`);
      return res.data || [];
    },
  });

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/cases/${caseId}/ai/analyze`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-runs", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-timeline", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
  });

  const latestSummaryRun = (runs || []).find(
    (r) => r.type === "CASE_SUMMARY" && r.status === "COMPLETED" && r.normalizedOutput
  );
  const output = latestSummaryRun?.normalizedOutput;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton variant="card" className="h-24 w-full" />
        <Card>
          <CardHeader>
            <Skeleton variant="text" className="h-5 w-48" />
            <Skeleton variant="text" className="h-3.5 w-72" />
          </CardHeader>
          <CardContent className="space-y-4">
            <SkeletonText lines={4} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <Card>
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent">
              <Scale className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-sm font-bold text-foreground">
                  Statutory Case Brief & Risk Analysis
                </h3>
                {latestSummaryRun && (
                  <Badge variant="success" size="sm" dot>
                    Generated {formatDateTime(latestSummaryRun.completedAt || latestSummaryRun.createdAt)}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Synthesizes your statements and OCR-extracted evidence against applicable Indian statutes with strict source provenance.
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => analyzeMutation.mutate()}
            isLoading={analyzeMutation.isPending}
            loadingText="Analyzing…"
            leftIcon={
              latestSummaryRun ? (
                <RefreshCw className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )
            }
            className="shrink-0"
          >
            {latestSummaryRun ? "Refresh Legal Analysis" : "Run Statutory Analysis"}
          </Button>
        </CardContent>
      </Card>

      {analyzeMutation.isError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {(analyzeMutation.error as any)?.message ||
              "Failed to generate statutory analysis. Ensure you have at least one statement or processed evidence document."}
          </span>
        </div>
      )}

      {!output ? (
        <Card variant="muted" className="border-dashed">
          <CardContent className="p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h4 className="font-heading text-base font-bold text-foreground">
                No Statutory Brief Generated Yet
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Complete your AI intake interview or upload supporting receipts and notices in the Evidence Vault, then run Statutory Analysis to map applicable Indian laws, strengths, and missing gaps.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <Button variant="outline" size="sm" onClick={() => onNavigateTab("interview")}>
                Go to AI Interview
              </Button>
              <Button variant="outline" size="sm" onClick={() => onNavigateTab("evidence")}>
                Upload Evidence
              </Button>
              <Button
                size="sm"
                onClick={() => analyzeMutation.mutate()}
                isLoading={analyzeMutation.isPending}
                leftIcon={<Sparkles className="w-3.5 h-3.5" />}
              >
                Generate Brief Now
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Executive Summary + Key Issues + Relief Sought */}
          <Card>
            <CardHeader bordered className="pb-4 mb-4">
              <CardTitle>Executive Case Summary</CardTitle>
              <CardDescription>
                Objective factual overview prepared for advocate review
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-xs sm:text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {output.summary}
              </p>

              {output.keyIssues && output.keyIssues.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <ListChecks className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    <span>Key Legal Issues Identified</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {output.keyIssues.map((issue, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/35 px-3 py-2 text-xs text-foreground"
                      >
                        <span className="font-mono text-[10px] font-bold text-accent mt-0.5 tabular-nums">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="leading-relaxed">{issue}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-3.5 rounded-xl border border-border border-l-4 border-l-accent bg-muted/35 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-accent">
                  Primary Relief Sought
                </span>
                <p className="text-xs font-medium text-foreground leading-relaxed">
                  {Array.isArray(output.reliefSought)
                    ? output.reliefSought.join(" • ")
                    : output.reliefSought}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Applicable Indian Statutory Provisions */}
          <Card>
            <CardHeader bordered className="pb-4 mb-4">
              <CardTitle className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-accent" aria-hidden="true" />
                Applicable Indian Statutory Provisions
              </CardTitle>
              <CardDescription>
                Relevant Acts and Sections identified from your dispute facts
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!output.statutoryProvisions || output.statutoryProvisions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No specific statutory sections mapped yet. Click &ldquo;Refresh Legal Analysis&rdquo; after adding evidence or statements.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {output.statutoryProvisions.map((prov, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-border border-l-2 border-l-accent bg-muted/25 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-foreground leading-snug">{prov.act}</span>
                        <Badge variant="accent" size="sm" className="shrink-0 font-mono">
                          {prov.section}
                        </Badge>
                      </div>
                      {prov.applicabilityNote && (
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          {prov.applicabilityNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Strengths vs Weaknesses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border-emerald-500/25 bg-emerald-500/5">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Case Strengths
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {output.strengths && output.strengths.length > 0 ? (
                  output.strengths.map((s, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-foreground leading-relaxed">
                      <span className="text-emerald-500 font-bold mt-0.5" aria-hidden="true">•</span>
                      <span>{s}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">No case strengths recorded yet.</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-amber-500/25 bg-amber-500/5">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2 text-amber-700 dark:text-amber-300">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" /> Potential Weaknesses & Defenses
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {output.weaknesses && output.weaknesses.length > 0 ? (
                  output.weaknesses.map((w, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-foreground leading-relaxed">
                      <span className="text-amber-500 font-bold mt-0.5" aria-hidden="true">•</span>
                      <span>{w}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground">No opposing defenses flagged yet.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Missing Information & Actionable Gaps */}
          {output.missingInformation && output.missingInformation.length > 0 && (
            <Card className="border-rose-500/30 bg-rose-500/5">
              <CardHeader
                className="pb-3"
                action={
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => onNavigateTab("evidence")}
                    rightIcon={<ArrowRight className="w-3 h-3" />}
                  >
                    Upload Missing Docs
                  </Button>
                }
              >
                <CardTitle className="text-sm flex items-center gap-2 text-rose-700 dark:text-rose-400">
                  <HelpCircle className="w-4 h-4" aria-hidden="true" /> Missing Information & Evidence Gaps
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {output.missingInformation.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-foreground leading-relaxed">
                    <span className="text-rose-500 font-bold" aria-hidden="true">!</span>
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Grounded Source Provenance */}
          {latestSummaryRun?.sources && latestSummaryRun.sources.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  Verified Source Provenance ({latestSummaryRun.sources.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {latestSummaryRun.sources.map((src) => (
                  <Badge key={src.id} variant="outline" size="lg">
                    {src.evidence
                      ? `Doc: ${src.evidence.originalName}`
                      : `Statement (${src.statement?.type || "CITIZEN"})`}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
