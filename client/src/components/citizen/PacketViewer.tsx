import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  FileText,
  Download,
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  Layers,
  Calendar,
  Eye,
  AlertCircle,
  CheckCircle2,
  Circle,
  RefreshCw,
} from "lucide-react";
import { api, axiosInstance } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Skeleton } from "../ui/Skeleton";
import { formatDateTime } from "../../lib/utils";

export interface PacketVersion {
  id: string;
  caseId: string;
  version: number;
  storageKey: string;
  sha256: string;
  generatedAt: string;
}

export function PacketViewer({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [downloadingVersion, setDownloadingVersion] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewVersion, setPreviewVersion] = useState<number | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [packetError, setPacketError] = useState<string | null>(null);

  // Fetch available packets
  const { data: packets, isLoading, refetch } = useQuery<PacketVersion[]>({
    queryKey: ["case-packets", caseId],
    queryFn: async () => {
      const res = await api.get<PacketVersion[]>(`/cases/${caseId}/packets`);
      return res.data || [];
    },
  });

  // Pre-flight readiness queries (reusing cache where available)
  const { data: statements } = useQuery<any[]>({
    queryKey: ["case-statements", caseId],
    queryFn: async () => (await api.get<any[]>(`/cases/${caseId}/statements`)).data || [],
  });
  const { data: evidence } = useQuery<any[]>({
    queryKey: ["case-evidence", caseId],
    queryFn: async () => (await api.get<any[]>(`/cases/${caseId}/evidence`)).data || [],
  });
  const { data: timeline } = useQuery<any[]>({
    queryKey: ["case-timeline", caseId],
    queryFn: async () => (await api.get<any[]>(`/cases/${caseId}/timeline`)).data || [],
  });

  // Generate packet mutation
  const generatePacketMutation = useMutation({
    mutationFn: async () => {
      setPacketError(null);
      const res = await api.post(`/cases/${caseId}/packets/generate`);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["case-packets", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
      refetch();
    },
    onError: (err: any) => {
      setPacketError(err?.message || "Failed to compile court packet");
    },
  });

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handlePreview = async (version: number) => {
    setPacketError(null);
    setLoadingPreview(true);
    try {
      const response = await axiosInstance.get(`/cases/${caseId}/packets/${version}/file`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
      const objectUrl = URL.createObjectURL(blob);
      setPreviewUrl(objectUrl);
      setPreviewVersion(version);
    } catch (err: any) {
      setPacketError(err?.message || "Failed to load PDF preview");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownload = async (version: number) => {
    setPacketError(null);
    setDownloadingVersion(version);
    try {
      const response = await axiosInstance.get(`/cases/${caseId}/packets/${version}/file`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "application/pdf" });
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `NyayaPacket_v${version}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err: any) {
      setPacketError(err?.message || "Failed to download court packet");
    } finally {
      setDownloadingVersion(null);
    }
  };

  const latestPacket = packets && packets.length > 0 ? packets[0] : null;

  const preflightItems = [
    { label: "Citizen Statement", ok: (statements?.length || 0) > 0 },
    { label: "Evidence Index", ok: (evidence?.length || 0) > 0 },
    { label: "Chronological Timeline", ok: (timeline?.length || 0) > 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Dossier Header Card */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent" size="sm" dot>
                  Court-Ready PDF Dossier
                </Badge>
                {latestPacket && (
                  <Badge variant="success" size="sm" dot>
                    v{latestPacket.version} Compiled
                  </Badge>
                )}
              </div>
              <CardTitle className="text-xl">
                Tamper-Evident Case Packet
              </CardTitle>
              <CardDescription className="max-w-xl">
                Compiles your verified statements, statutory provisions, chronological timeline, party roster, and SHA-256 evidence index into a signed PDF submission packet.
              </CardDescription>
            </div>

            <Button
              variant="default"
              size="sm"
              leftIcon={<Sparkles className="w-4 h-4 text-accent" />}
              onClick={() => generatePacketMutation.mutate()}
              isLoading={generatePacketMutation.isPending}
              loadingText="Compiling…"
              className="shrink-0"
            >
              {latestPacket ? "Recompile New Version" : "Compile Court Packet"}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Pre-flight Readiness Bar */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3.5 rounded-xl bg-muted/35 border border-border/70 text-xs">
            <span className="font-bold text-muted-foreground text-[11px] uppercase tracking-wider">
              Dossier Contents:
            </span>
            {preflightItems.map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-1.5 font-medium">
                {item.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-muted-foreground/50" aria-hidden="true" />
                )}
                <span className={item.ok ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
              </span>
            ))}
          </div>

          {packetError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{packetError}</span>
            </div>
          )}

          {latestPacket && (
            <>
              {/* SHA-256 Cryptographic Hash Banner */}
              <div className="p-4 rounded-xl border border-border border-l-4 border-l-accent bg-muted/30 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-accent flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    SHA-256 Tamper-Proof Cryptographic Digest
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    Compiled {formatDateTime(latestPacket.generatedAt)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-card border border-border">
                  <code className="text-xs font-mono text-foreground break-all">{latestPacket.sha256}</code>
                  <Button
                    variant="ghost"
                    size="xs"
                    leftIcon={
                      copiedHash === latestPacket.sha256 ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )
                    }
                    onClick={() => handleCopyHash(latestPacket.sha256)}
                    className="shrink-0"
                  >
                    {copiedHash === latestPacket.sha256 ? "Copied" : "Copy"}
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <FileText className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>PDF with Embedded Verification Seals</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                    onClick={() => handlePreview(latestPacket.version)}
                    isLoading={loadingPreview}
                  >
                    Preview v{latestPacket.version} In-Browser
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => handleDownload(latestPacket.version)}
                    isLoading={downloadingVersion === latestPacket.version}
                  >
                    Download PDF
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Inline PDF Previewer */}
      {previewUrl && (
        <Card className="overflow-hidden">
          <CardHeader
            bordered
            className="py-3.5 px-5 mb-0"
            action={
              <Button variant="ghost" size="xs" onClick={() => setPreviewUrl(null)}>
                Close Preview
              </Button>
            }
          >
            <CardTitle className="text-sm flex items-center gap-2 tabular-nums">
              <FileText className="w-4 h-4 text-accent" aria-hidden="true" />
              Court Dossier Preview — Version {previewVersion}.0
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <iframe
              src={previewUrl}
              title={`Court Packet v${previewVersion}`}
              className="w-full h-[460px] sm:h-[640px] border-0 bg-muted/20"
            />
          </CardContent>
        </Card>
      )}

      {/* Packet Version History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-heading text-sm font-bold text-foreground flex items-center gap-2">
            <Layers className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Dossier Version History ({packets?.length || 0})</span>
          </h4>
          <Button
            variant="ghost"
            size="xs"
            leftIcon={<RefreshCw className="w-3 h-3" />}
            onClick={() => refetch()}
          >
            Refresh
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2].map((i) => (
              <Skeleton key={i} variant="card" className="h-18 w-full" />
            ))}
          </div>
        ) : !packets || packets.length === 0 ? (
          <Card variant="muted" className="p-8 text-center border-dashed text-xs text-muted-foreground">
            No packet has been compiled yet. Click &ldquo;Compile Court Packet&rdquo; above once you have finished your intake and uploaded evidence.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {packets.map((pkt) => (
              <Card
                key={pkt.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-foreground/20"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-bold text-xs text-foreground tabular-nums">
                      Version {pkt.version}.0
                    </span>
                    <Badge variant="outline" size="sm">
                      Official Dossier
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" aria-hidden="true" /> {formatDateTime(pkt.generatedAt)}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span className="font-mono text-[10px]">SHA: {pkt.sha256.slice(0, 16)}...</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                    onClick={() => handlePreview(pkt.version)}
                  >
                    Preview
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => handleDownload(pkt.version)}
                    isLoading={downloadingVersion === pkt.version}
                  >
                    Download PDF
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
