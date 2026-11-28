import { useState, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Music,
  CheckCircle2,
  Clock,
  AlertCircle,
  Download,
  Eye,
  Copy,
  Check,
  Shield,
  RefreshCw,
  Trash2,
  Pencil,
  Search,
  RotateCcw,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Input } from "../ui/Input";
import { Skeleton } from "../ui/Skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../ui/Dialog";
import { formatBytes, formatDate, cn } from "../../lib/utils";

export interface EvidenceItem {
  id: string;
  caseId: string;
  originalName: string;
  mimeType: string;
  fileSize: string;
  fileType: "DOCUMENT" | "IMAGE" | "AUDIO" | "VIDEO";
  sha256: string;
  description?: string | null;
  processingStatus: "UPLOADED" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  extractedText?: string | null;
  uploadedAt: string;
  processedAt?: string | null;
}

export function EvidenceManager({ caseId }: { caseId: string }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  // Filter & search state
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "DOCUMENT" | "IMAGE" | "AUDIO">("ALL");

  // Inspector & Edit Modals
  const [viewingEvidence, setViewingEvidence] = useState<EvidenceItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [editingEvidence, setEditingEvidence] = useState<EvidenceItem | null>(null);
  const [editDescInput, setEditDescInput] = useState("");
  const [deletingEvidence, setDeletingEvidence] = useState<EvidenceItem | null>(null);

  // Fetch evidence items for the case
  const { data: evidenceItems, isLoading, refetch } = useQuery<EvidenceItem[]>({
    queryKey: ["case-evidence", caseId],
    queryFn: async () => {
      const res = await api.get<EvidenceItem[]>(`/cases/${caseId}/evidence`);
      return res.data || [];
    },
    refetchInterval: (query) => {
      const hasPending = query.state.data?.some(
        (e) => e.processingStatus === "QUEUED" || e.processingStatus === "PROCESSING"
      );
      return hasPending ? 4000 : false;
    },
  });

  const computeSHA256 = async (file: File): Promise<string> => {
    const buffer = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    const hashArray = Array.from(new Uint8Array(digest));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  };

  const getEvidenceType = (mime: string): "DOCUMENT" | "IMAGE" | "AUDIO" => {
    if (mime.startsWith("image/")) return "IMAGE";
    if (mime.startsWith("audio/")) return "AUDIO";
    return "DOCUMENT";
  };

  const uploadSingleFile = async (file: File, label: string) => {
    const sha256 = await computeSHA256(file);
    const fileType = getEvidenceType(file.type);

    const presignedRes = await api.post<{ uploadUrl: string; storageKey: string }>(
      `/cases/${caseId}/evidence/upload-url`,
      {
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        fileSize: file.size,
        fileType,
      }
    );

    const { uploadUrl, storageKey } = presignedRes.data!;

    try {
      await axios.put(uploadUrl, file, {
        headers: {
          "Content-Type": file.type || "application/octet-stream",
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round(25 + (progressEvent.loaded / progressEvent.total) * 65));
          }
        },
      });
    } catch {
      await api.post(
        `/cases/${caseId}/evidence/upload-relay?storageKey=${encodeURIComponent(storageKey)}`,
        file,
        {
          headers: {
            "Content-Type": file.type || "application/octet-stream",
          },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              setUploadProgress(Math.round(25 + (progressEvent.loaded / progressEvent.total) * 65));
            }
          },
        }
      );
    }

    await api.post(`/cases/${caseId}/evidence/complete`, {
      storageKey,
      originalName: file.name,
      mimeType: file.type || "application/octet-stream",
      fileSize: file.size,
      fileType,
      sha256,
      description: label.trim() || undefined,
    });
  };

  const uploadMutation = useMutation({
    mutationFn: async (files: File[]) => {
      setActionError(null);
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatusText(`Uploading ${i + 1} of ${files.length}: ${file.name}`);
        setUploadProgress(15);
        await uploadSingleFile(file, files.length === 1 ? uploadDescription : "");
        setUploadProgress(100);
      }
    },
    onSuccess: () => {
      setUploadDescription("");
      setTimeout(() => {
        setUploadProgress(null);
        setUploadStatusText(null);
      }, 800);
      queryClient.invalidateQueries({ queryKey: ["case-evidence", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setUploadProgress(null);
      setUploadStatusText(null);
      setActionError(err?.message || "Failed to upload evidence file");
    },
  });

  const reprocessMutation = useMutation({
    mutationFn: async (evidenceId: string) => {
      await api.post(`/cases/${caseId}/evidence/${evidenceId}/reprocess`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["case-evidence", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to queue reprocessing");
    },
  });

  const updateDescMutation = useMutation({
    mutationFn: async ({ id, description }: { id: string; description: string }) => {
      await api.patch(`/cases/${caseId}/evidence/${id}`, { description });
    },
    onSuccess: () => {
      setEditingEvidence(null);
      queryClient.invalidateQueries({ queryKey: ["case-evidence", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to update evidence description");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (evidenceId: string) => {
      await api.delete(`/cases/${caseId}/evidence/${evidenceId}`);
    },
    onSuccess: () => {
      setDeletingEvidence(null);
      queryClient.invalidateQueries({ queryKey: ["case-evidence", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
    },
    onError: (err: any) => {
      setActionError(err?.message || "Failed to delete evidence");
    },
  });

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    uploadMutation.mutate(Array.from(files));
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const openInspector = async (item: EvidenceItem) => {
    setViewingEvidence(item);
    setPreviewUrl(null);
    setLoadingPreview(true);
    try {
      const res = await api.get<{ downloadUrl: string }>(
        `/cases/${caseId}/evidence/${item.id}/download`
      );
      if (res.data?.downloadUrl) {
        setPreviewUrl(res.data.downloadUrl);
      }
    } catch {
      // Preview URL optional if OCR text is still viewable
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownload = async (evidenceId: string) => {
    setActionError(null);
    try {
      const res = await api.get<{ downloadUrl: string }>(
        `/cases/${caseId}/evidence/${evidenceId}/download`
      );
      if (res.data?.downloadUrl) {
        window.open(res.data.downloadUrl, "_blank");
      }
    } catch (err: any) {
      setActionError(err?.message || "Failed to generate download link");
    }
  };

  const filteredItems = useMemo(() => {
    return (evidenceItems || []).filter((item) => {
      if (typeFilter !== "ALL" && item.fileType !== typeFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = item.originalName.toLowerCase().includes(q);
        const matchDesc = (item.description || "").toLowerCase().includes(q);
        const matchText = (item.extractedText || "").toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchText) return false;
      }
      return true;
    });
  }, [evidenceItems, typeFilter, search]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return (
          <Badge variant="success" className="text-[10px]">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Parsed
          </Badge>
        );
      case "PROCESSING":
        return (
          <Badge variant="accent" className="text-[10px] animate-pulse">
            <RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Extracting...
          </Badge>
        );
      case "QUEUED":
      case "UPLOADED":
        return (
          <Badge variant="secondary" className="text-[10px]">
            <Clock className="w-3 h-3 mr-1" /> Queued
          </Badge>
        );
      case "FAILED":
        return (
          <Badge variant="destructive" className="text-[10px]">
            <AlertCircle className="w-3 h-3 mr-1" /> Failed
          </Badge>
        );
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case "IMAGE":
        return <ImageIcon className="w-5 h-5 text-accent" />;
      case "AUDIO":
        return <Music className="w-5 h-5 text-emerald-500" />;
      default:
        return <FileText className="w-5 h-5 text-primary" />;
    }
  };

  return (
    <div className="space-y-5">
      {/* Upload Dropzone */}
      <Card>
        <CardHeader
          className="pb-3"
          action={
            <Badge variant="outline" size="sm" dot>
              SHA-256 Cryptographically Sealed
            </Badge>
          }
        >
          <CardTitle className="flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-accent" aria-hidden="true" />
            <span>Evidence Vault</span>
          </CardTitle>
          <CardDescription>
            Drop single or multiple files (receipts, WhatsApp screenshots, legal notices, audio recordings). Files are hashed in-browser and OCR-indexed automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            inputSize="sm"
            placeholder="Optional label for single file upload (e.g. Oct 2026 Rent Receipt or Service Center Denial Email)"
            value={uploadDescription}
            onChange={(e) => setUploadDescription(e.target.value)}
          />

          <div
            role="button"
            tabIndex={0}
            aria-label="Upload evidence files by clicking or dragging and dropping"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all duration-150",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
              isDragging
                ? "border-accent bg-accent/10 scale-[0.99]"
                : "border-border hover:border-accent/60 hover:bg-muted/25"
            )}
          >
            <input
              type="file"
              multiple
              ref={fileInputRef}
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.mp3,.wav,.m4a,.ogg,.doc,.docx"
            />
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent flex items-center justify-center mx-auto mb-2.5">
              <UploadCloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-xs sm:text-sm font-bold text-foreground">
              Click or drag &amp; drop one or more evidence files
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              PDF, PNG, JPG, WEBP, MP3, WAV, M4A, DOCX (Max 100MB per file)
            </p>
          </div>

          {uploadProgress !== null && (
            <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2">
              <div className="flex justify-between text-xs font-semibold tabular-nums">
                <span>{uploadStatusText || "Hashing & Uploading..."}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={uploadProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full bg-border h-2 rounded-full overflow-hidden"
              >
                <div
                  className="bg-accent h-full transition-all duration-300 rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter evidence by type">
          {(["ALL", "DOCUMENT", "IMAGE", "AUDIO"] as const).map((t) => (
            <Button
              key={t}
              type="button"
              size="xs"
              variant={typeFilter === t ? "default" : "outline"}
              onClick={() => setTypeFilter(t)}
            >
              {t === "ALL" ? `All (${evidenceItems?.length || 0})` : t}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Input
            inputSize="sm"
            leftIcon={<Search />}
            placeholder="Search filenames, labels, or OCR text..."
            containerClassName="w-full sm:w-64"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => refetch()}
            aria-label="Refresh evidence list"
            title="Refresh evidence list"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Evidence List */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="card" className="h-18 w-full" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <Card variant="muted" className="border-dashed p-8 text-center text-xs text-muted-foreground">
          {evidenceItems && evidenceItems.length > 0
            ? "No evidence items match your current filter."
            : "No evidence documents attached to this case yet. Upload contracts, notices, or payment proofs above."}
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <Card
              key={item.id}
              className="hover:border-foreground/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 overflow-hidden flex-1">
                <div className="w-10 h-10 rounded-xl bg-muted/80 border border-border/60 flex items-center justify-center shrink-0">
                  {getFileIcon(item.fileType)}
                </div>
                <div className="space-y-1 overflow-hidden flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs sm:text-sm font-bold text-foreground truncate" title={item.originalName}>
                      {item.originalName}
                    </p>
                    {item.description && (
                      <Badge variant="secondary" size="sm">
                        {item.description}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
                    <span>{formatBytes(parseInt(item.fileSize, 10))}</span>
                    <span aria-hidden="true">•</span>
                    <span>Uploaded {formatDate(item.uploadedAt)}</span>
                    <span aria-hidden="true">•</span>
                    <button
                      type="button"
                      onClick={() => handleCopyHash(item.sha256)}
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground hover:text-foreground bg-muted/60 px-1.5 py-0.5 rounded border border-border/50 transition-colors cursor-pointer"
                      title="Click to copy full SHA-256 hash"
                    >
                      <Shield className="w-2.5 h-2.5 text-accent" aria-hidden="true" />
                      <span>{item.sha256.slice(0, 10)}...</span>
                      {copiedHash === item.sha256 ? (
                        <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Status & Actions */}
              <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0 flex-wrap">
                {getStatusBadge(item.processingStatus)}

                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Eye className="w-3.5 h-3.5" />}
                  onClick={() => openInspector(item)}
                >
                  Inspect
                </Button>

                {item.processingStatus === "FAILED" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => reprocessMutation.mutate(item.id)}
                    isLoading={reprocessMutation.isPending}
                    title="Retry OCR / Transcription"
                  >
                    Retry
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    setEditingEvidence(item);
                    setEditDescInput(item.description || "");
                  }}
                  aria-label="Edit label"
                  title="Edit label"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </Button>

                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleDownload(item.id)}
                  aria-label="Download original file"
                  title="Download original file"
                >
                  <Download className="w-3.5 h-3.5" />
                </Button>

                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  onClick={() => setDeletingEvidence(item)}
                  aria-label="Delete evidence"
                  title="Delete evidence"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Rich Evidence Inspector Modal */}
      <Dialog open={!!viewingEvidence} onOpenChange={() => setViewingEvidence(null)}>
        <DialogContent size="xl" onClose={() => setViewingEvidence(null)}>
          {viewingEvidence && (
            <div className="space-y-4">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <FileText className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span className="truncate">{viewingEvidence.originalName}</span>
                </DialogTitle>
                <DialogDescription className="font-mono text-[11px] break-all">
                  SHA-256: {viewingEvidence.sha256}
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Original File Preview
                  </span>
                  <div className="rounded-xl border border-border bg-muted/30 h-72 flex items-center justify-center overflow-hidden p-2">
                    {loadingPreview ? (
                      <RefreshCw className="w-5 h-5 animate-spin text-muted-foreground" />
                    ) : !previewUrl ? (
                      <p className="text-xs text-muted-foreground">Preview unavailable. Use download button below.</p>
                    ) : viewingEvidence.fileType === "IMAGE" ? (
                      <img
                        src={previewUrl}
                        alt={viewingEvidence.originalName}
                        className="max-h-full max-w-full object-contain rounded-lg"
                      />
                    ) : viewingEvidence.fileType === "AUDIO" ? (
                      <audio controls src={previewUrl} className="w-full" />
                    ) : viewingEvidence.mimeType === "application/pdf" ? (
                      <iframe
                        src={previewUrl}
                        title={viewingEvidence.originalName}
                        className="w-full h-full rounded-lg border-0"
                      />
                    ) : (
                      <div className="text-center space-y-2">
                        <FileText className="w-8 h-8 text-muted-foreground mx-auto" />
                        <p className="text-xs text-muted-foreground">Inline preview not supported for this document format.</p>
                        <Button size="sm" variant="outline" onClick={() => handleDownload(viewingEvidence.id)}>
                          Download File
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      OCR / Audio Transcript
                    </span>
                    {viewingEvidence.extractedText && (
                      <Button
                        variant="ghost"
                        size="xs"
                        leftIcon={copiedText ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        onClick={() => {
                          navigator.clipboard.writeText(viewingEvidence.extractedText || "");
                          setCopiedText(true);
                          setTimeout(() => setCopiedText(false), 1800);
                        }}
                      >
                        {copiedText ? "Copied" : "Copy Text"}
                      </Button>
                    )}
                  </div>
                  <div className="p-4 rounded-xl bg-muted/45 border border-border text-xs leading-relaxed h-72 overflow-y-auto whitespace-pre-wrap font-sans">
                    {viewingEvidence.extractedText || "No textual content extracted yet."}
                  </div>
                </div>
              </div>

              <DialogFooter className="sm:justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => reprocessMutation.mutate(viewingEvidence.id)}
                  isLoading={reprocessMutation.isPending}
                >
                  Re-run Extraction
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Download className="w-3.5 h-3.5" />}
                    onClick={() => handleDownload(viewingEvidence.id)}
                  >
                    Download
                  </Button>
                  <Button variant="default" size="sm" onClick={() => setViewingEvidence(null)}>
                    Close
                  </Button>
                </div>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Description Modal */}
      <Dialog open={!!editingEvidence} onOpenChange={(o) => !o && setEditingEvidence(null)}>
        <DialogContent size="sm" onClose={() => setEditingEvidence(null)}>
          <DialogHeader>
            <DialogTitle>Edit Evidence Label</DialogTitle>
            <DialogDescription>
              Add a descriptive label for <span className="font-semibold text-foreground">{editingEvidence?.originalName}</span>.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingEvidence) return;
              updateDescMutation.mutate({ id: editingEvidence.id, description: editDescInput });
            }}
            className="space-y-4"
          >
            <Input
              label="Descriptive Label"
              placeholder="e.g. Signed Lease Agreement Page 1-4"
              value={editDescInput}
              onChange={(e) => setEditDescInput(e.target.value)}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingEvidence(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateDescMutation.isPending}>
                Save Label
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deletingEvidence} onOpenChange={(o) => !o && setDeletingEvidence(null)}>
        <DialogContent size="sm" onClose={() => setDeletingEvidence(null)}>
          <DialogHeader>
            <DialogTitle className="text-destructive">Remove Evidence File?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{" "}
              <span className="font-semibold text-foreground">{deletingEvidence?.originalName}</span> from this case?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingEvidence(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              isLoading={deleteMutation.isPending}
              onClick={() => deletingEvidence && deleteMutation.mutate(deletingEvidence.id)}
            >
              Remove File
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
