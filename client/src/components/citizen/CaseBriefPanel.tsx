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
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Skeleton } from "../ui/Skeleton";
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
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Control Bar */}
      <div className="p-4 sm:p-5 rounded-xl border border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">Statutory Case Brief & Risk Analysis</h3>
            {latestSummaryRun && (
              <Badge variant="success" className="text-[10px]">
                Generated {formatDateTime(latestSummaryRun.completedAt || latestSummaryRun.createdAt)}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Synthesizes your statements and OCR-extracted evidence against applicable Indian statutes with strict source provenance.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => analyzeMutation.mutate()}
          isLoading={analyzeMutation.isPending}
          className="gap-1.5 font-bold shrink-0"
        >
          {latestSummaryRun ? <RefreshCw className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
          {latestSummaryRun ? "Refresh Legal Analysis" : "Run Statutory Analysis"}
        </Button>
      </div>

      {analyzeMutation.isError && (
        <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{(analyzeMutation.error as any)?.message || "Failed to generate statutory analysis. Ensure you have at least one statement or processed evidence document."}</span>
        </div>
      )}

      {!output ? (
        <Card className="border-dashed border-border bg-card/60">
          <CardContent className="p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h4 className="text-base font-bold text-foreground">No Statutory Brief Generated Yet</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Complete your AI intake interview or upload supporting receipts/notices in the Evidence Vault, then run Statutory Analysis to map applicable Indian laws, strengths, and missing gaps.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <Button variant="outline" size="sm" onClick={() => onNavigateTab("interview")}>
                Go to AI Interview
              </Button>
              <Button variant="outline" size="sm" onClick={() => onNavigateTab("evidence")}>
                Upload Evidence
              </Button>
              <Button size="sm" onClick={() => analyzeMutation.mutate()} isLoading={analyzeMutation.isPending} className="gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Generate Brief Now
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Executive Summary + Relief Sought */}
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold">Executive Case Summary</CardTitle>
              <CardDescription className="text-xs">
                Objective factual overview prepared for advocate review
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs sm:text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {output.summary}
              </p>

              <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  Primary Relief Sought
                </span>
                <p className="text-xs font-medium text-foreground">
                  {Array.isArray(output.reliefSought)
                    ? output.reliefSought.join(" • ")
                    : output.reliefSought}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Applicable Indian Statutory Provisions */}
          <Card className="border-border bg-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-500" />
                Applicable Indian Statutory Provisions
              </CardTitle>
              <CardDescription className="text-xs">
                Relevant Acts and Sections identified from your dispute facts
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!output.statutoryProvisions || output.statutoryProvisions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No specific statutory sections mapped yet. Click "Refresh Legal Analysis" after adding evidence or statements.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {output.statutoryProvisions.map((prov, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl border border-border bg-muted/20 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-foreground">{prov.act}</span>
                        <Badge variant="accent" className="text-[10px] shrink-0">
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

          {/* Strengths vs Weaknesses + Key Issues */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border-emerald-500/20 bg-emerald-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" /> Case Strengths
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(output.strengths || []).map((s, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-foreground">
                    <span className="text-emerald-500 font-bold mt-0.5">•</span>
                    <span>{s}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-amber-500/20 bg-amber-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-amber-700 dark:text-amber-400">
                  <ShieldAlert className="w-4 h-4" /> Potential Weaknesses & Defenses
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(output.weaknesses || []).map((w, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-foreground">
                    <span className="text-amber-500 font-bold mt-0.5">•</span>
                    <span>{w}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Missing Information & Actionable Gaps */}
          {output.missingInformation && output.missingInformation.length > 0 && (
            <Card className="border-rose-500/30 bg-rose-500/5">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <CardTitle className="text-sm font-bold flex items-center gap-2 text-rose-700 dark:text-rose-400">
                    <HelpCircle className="w-4 h-4" /> Missing Information & Evidence Gaps
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onNavigateTab("evidence")}
                    className="h-7 text-[11px] gap-1"
                  >
                    Upload Missing Docs <ArrowRight className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {output.missingInformation.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-foreground">
                    <span className="text-rose-500 font-bold">!</span>
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Grounded Source Provenance */}
          {latestSummaryRun?.sources && latestSummaryRun.sources.length > 0 && (
            <Card className="border-border bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> Verified Source Provenance ({latestSummaryRun.sources.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {latestSummaryRun.sources.map((src) => (
                  <Badge key={src.id} variant="outline" className="text-[11px] py-1 px-2.5">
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
