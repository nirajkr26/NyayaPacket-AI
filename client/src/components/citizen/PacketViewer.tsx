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
      <Card className="border-border bg-card overflow-hidden">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge variant="accent" className="text-[10px]">
                  Court-Ready PDF Dossier
                </Badge>
                {latestPacket && (
                  <Badge variant="success" className="text-[10px]">
                    v{latestPacket.version} Compiled
                  </Badge>
                )}
              </div>
              <CardTitle className="text-xl font-bold text-foreground">
                Tamper-Evident Case Packet
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground max-w-xl">
                Compiles your verified statements, statutory provisions, chronological timeline, party roster, and SHA-256 evidence index into a signed PDF submission packet.
              </CardDescription>
            </div>

            <Button
              variant="default"
              size="sm"
              onClick={() => generatePacketMutation.mutate()}
              isLoading={generatePacketMutation.isPending}
              className="gap-2 font-bold shadow-sm shrink-0"
            >
              <Sparkles className="w-4 h-4 text-accent" />
              <span>{latestPacket ? "Recompile New Version" : "Compile Court Packet"}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Pre-flight Readiness Bar */}
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-muted/30 border border-border/60 text-xs">
            <span className="font-bold text-muted-foreground text-[11px] uppercase tracking-wider">
              Dossier Contents:
            </span>
            {preflightItems.map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-1.5 font-medium">
                {item.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-muted-foreground/50" />
                )}
                <span className={item.ok ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
              </span>
            ))}
          </div>

          {packetError && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{packetError}</span>
            </div>
          )}

          {latestPacket && (
            <>
              {/* SHA-256 Cryptographic Hash Banner */}
              <div className="p-4 rounded-xl bg-primary/5 border border-primary/20 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" /> SHA-256 Tamper-Proof Cryptographic Digest
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    Compiled {formatDateTime(latestPacket.generatedAt)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-background border border-border">
                  <code className="text-xs font-mono text-foreground break-all">{latestPacket.sha256}</code>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 shrink-0 text-xs gap-1"
                    onClick={() => handleCopyHash(latestPacket.sha256)}
                  >
                    {copiedHash === latestPacket.sha256 ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedHash === latestPacket.sha256 ? "Copied" : "Copy"}</span>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <FileText className="w-4 h-4 text-primary" />
                  <span>PDF with Embedded Verification Seals</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePreview(latestPacket.version)}
                    isLoading={loadingPreview}
                    className="gap-1.5 text-xs"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview v{latestPacket.version} In-Browser
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleDownload(latestPacket.version)}
                    isLoading={downloadingVersion === latestPacket.version}
                    className="gap-1.5 font-bold text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PDF
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Inline PDF Previewer */}
      {previewUrl && (
        <Card className="border-border bg-card overflow-hidden">
          <CardHeader className="py-3 px-5 border-b border-border flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              Court Dossier Preview — Version {previewVersion}.0
            </CardTitle>
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setPreviewUrl(null)}>
              Close Preview
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <iframe
              src={previewUrl}
              title={`Court Packet v${previewVersion}`}
              className="w-full h-[640px] border-0 bg-muted/20"
            />
          </CardContent>
        </Card>
      )}

      {/* Packet Version History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary" /> Dossier Version History ({packets?.length || 0})
          </h4>
          <Button variant="ghost" size="sm" onClick={() => refetch()} className="h-7 text-xs gap-1">
            <RefreshCw className="w-3 h-3" /> Refresh
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-muted/40 animate-pulse border border-border" />
            ))}
          </div>
        ) : !packets || packets.length === 0 ? (
          <Card className="p-8 text-center border-dashed border-border text-xs text-muted-foreground">
            No packet has been compiled yet. Click "Compile Court Packet" above once you have finished your intake and uploaded evidence.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {packets.map((pkt) => (
              <Card
                key={pkt.id}
                className="border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-foreground">Version {pkt.version}.0</span>
                    <Badge variant="outline" className="text-[10px]">
                      Official Dossier
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {formatDateTime(pkt.generatedAt)}
                    </span>
                    <span>•</span>
                    <span className="font-mono text-[10px]">SHA: {pkt.sha256.slice(0, 16)}...</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => handlePreview(pkt.version)}
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => handleDownload(pkt.version)}
                    isLoading={downloadingVersion === pkt.version}
                  >
                    <Download className="w-3.5 h-3.5" /> Download PDF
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
