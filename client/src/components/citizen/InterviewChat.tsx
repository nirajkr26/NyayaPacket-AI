import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Send,
  Mic,
  MicOff,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileText,
  Scale,
  Plus,
  Languages,
  Circle,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../ui/Card";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Textarea } from "../ui/Textarea";
import { Skeleton } from "../ui/Skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "../ui/Dialog";
import { cn, formatDateTime } from "../../lib/utils";

interface InterviewMessage {
  id: string;
  role: "SYSTEM" | "ASSISTANT" | "USER" | "AI" | "CITIZEN";
  content: string;
  createdAt: string;
}

interface InterviewSession {
  id: string;
  caseId: string;
  isActive: boolean;
  messages: InterviewMessage[];
  completedAt?: string | null;
}

interface Statement {
  id: string;
  caseId: string;
  content: string;
  type: string;
  language: string;
  createdAt: string;
  author?: {
    id: string;
    fullName: string;
    role: string;
  };
}

const QUICK_REPLIES = [
  "Yes, I have written receipts/invoices for this.",
  "I already sent a legal notice / formal email.",
  "No written contract exists; it was verbal/WhatsApp.",
  "The total financial loss is approximately ₹",
];

export function InterviewChat({
  caseId,
  onStatementCompiled,
}: {
  caseId: string;
  onStatementCompiled?: () => void;
}) {
  const queryClient = useQueryClient();
  const [inputText, setInputText] = useState("");
  const [speechLang, setSpeechLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [isRecording, setIsRecording] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [showSupplementDialog, setShowSupplementDialog] = useState(false);
  const [supplementText, setSupplementText] = useState("");
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const {
    data: session,
    isLoading: sessionLoading,
    refetch: refetchSession,
  } = useQuery<InterviewSession>({
    queryKey: ["interview-session", caseId],
    queryFn: async () => {
      const res = await api.post<InterviewSession>(`/cases/${caseId}/interviews`);
      return res.data!;
    },
    staleTime: Infinity,
  });

  const { data: statements } = useQuery<Statement[]>({
    queryKey: ["case-statements", caseId],
    queryFn: async () => {
      const res = await api.get<Statement[]>(`/cases/${caseId}/statements`);
      return res.data || [];
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      if (!session) throw new Error("No active interview session");
      const res = await api.post(`/cases/${caseId}/interviews/${session.id}/messages`, {
        content,
      });
      return res.data;
    },
    onSuccess: () => {
      setInputText("");
      refetchSession();
    },
  });

  const completeInterviewMutation = useMutation({
    mutationFn: async () => {
      if (!session) throw new Error("No active interview session");
      const res = await api.post(`/cases/${caseId}/interviews/${session.id}/complete`);
      return res.data;
    },
    onSuccess: () => {
      setShowCompleteDialog(false);
      refetchSession();
      queryClient.invalidateQueries({ queryKey: ["case-details", caseId] });
      queryClient.invalidateQueries({ queryKey: ["case-statements", caseId] });
      if (onStatementCompiled) onStatementCompiled();
    },
  });

  const addSupplementMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await api.post(`/cases/${caseId}/statements`, {
        content,
        type: "MANUAL_CORRECTION",
        language: speechLang === "hi-IN" ? "hi" : "en",
      });
      return res.data;
    },
    onSuccess: () => {
      setSupplementText("");
      setShowSupplementDialog(false);
      queryClient.invalidateQueries({ queryKey: ["case-statements", caseId] });
    },
  });

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [session?.messages, sendMessageMutation.isPending]);

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || sendMessageMutation.isPending) return;
    sendMessageMutation.mutate(inputText.trim());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const toggleSpeechRecognition = () => {
    setSpeechError(null);
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechError("Speech recognition is not supported in this browser. Please type your response.");
      return;
    }

    if (isRecording) {
      setIsRecording(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = speechLang;
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsRecording(true);
      recognition.onend = () => setIsRecording(false);
      recognition.onerror = (event: any) => {
        setSpeechError(`Speech error: ${event.error}`);
        setIsRecording(false);
      };
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };

      recognition.start();
    } catch (err: any) {
      setSpeechError(err.message || "Failed to initialize microphone");
      setIsRecording(false);
    }
  };

  const messages = session?.messages || [];
  const isCompleted = session ? !session.isActive : false;

  const intakeSignals = useMemo(() => {
    const userCorpus = messages
      .filter((m) => m.role === "USER" || m.role === "CITIZEN")
      .map((m) => m.content.toLowerCase())
      .join(" ");

    return [
      {
        label: "Dates & Chronology Mentioned",
        met: /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d{1,2}[\/\-]\d{1,2}|\d{4}|yesterday|last week|last month)\b/i.test(
          userCorpus
        ),
      },
      {
        label: "Monetary Value / Damages Stated",
        met: /(₹|rs\.?|rupees|inr|\d{3,})/i.test(userCorpus),
      },
      {
        label: "Documentary / Digital Proof Noted",
        met: /(receipt|invoice|agreement|contract|whatsapp|email|screenshot|bill|notice|bank|upi|statement|photo)/i.test(
          userCorpus
        ),
      },
      {
        label: "Prior Notice / Communication Covered",
        met: /(notice|complained|contacted|called|emailed|replied|refused|denied|ignored)/i.test(userCorpus),
      },
      {
        label: "Desired Relief / Outcome Clarified",
        met: /(refund|compensation|return|deposit|salary|dues|evict|repair|cancel|recover|relief)/i.test(
          userCorpus
        ),
      },
    ];
  }, [messages]);

  const metCount = intakeSignals.filter((s) => s.met).length;

  return (
    <div className="space-y-5">
      {/* Interview Header Banner */}
      <Card>
        <CardContent className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary text-accent flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading text-sm font-bold text-foreground">
                  Guided AI Legal Intake
                </h3>
                {isCompleted ? (
                  <Badge variant="success" size="sm" dot>
                    Statement Compiled
                  </Badge>
                ) : (
                  <Badge variant="accent" size="sm" dot dotPulse>
                    Active Session
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Answer follow-up questions in English or Hindi to build a structured factual statement.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isCompleted ? (
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowSupplementDialog(true)}
              >
                Add Supplementary Note
              </Button>
            ) : (
              messages.length >= 2 && (
                <Button
                  size="sm"
                  variant="default"
                  leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                  onClick={() => setShowCompleteDialog(true)}
                >
                  Compile Citizen Statement
                </Button>
              )
            )}
          </div>
        </CardContent>
      </Card>

      {(speechError || sendMessageMutation.isError || completeInterviewMutation.isError) && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {speechError ||
              (sendMessageMutation.error as any)?.message ||
              (completeInterviewMutation.error as any)?.message ||
              "An error occurred during the intake session."}
          </span>
        </div>
      )}

      {/* Compiled & Supplementary Statements */}
      {statements && statements.length > 0 && (
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardHeader
            className="pb-3"
            action={
              <Badge variant="success" size="sm" dot>
                Linked to AI Analysis & Court Dossier
              </Badge>
            }
          >
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Recorded Citizen Statements ({statements.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {statements.map((stmt) => (
              <div
                key={stmt.id}
                className="p-4 rounded-xl bg-card border border-border space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <Badge variant="outline" size="sm">
                    {stmt.type.replace(/_/g, " ")}
                  </Badge>
                  <span className="tabular-nums">{formatDateTime(stmt.createdAt)}</span>
                </div>
                <div className="text-xs text-foreground leading-relaxed whitespace-pre-wrap font-sans">
                  {stmt.content}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Two-Column Intake Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Chat Stream (8 cols) */}
        <Card className="lg:col-span-8 overflow-hidden">
          <CardContent className="p-0">
            <div
              ref={chatScrollRef}
              aria-live="polite"
              aria-label="Intake interview conversation"
              className="h-[380px] sm:h-[440px] overflow-y-auto p-4 sm:p-5 space-y-4"
            >
              {sessionLoading ? (
                <div className="space-y-4 py-2">
                  <div className="flex gap-3">
                    <Skeleton variant="circular" className="w-7 h-7 shrink-0" />
                    <Skeleton className="h-16 w-2/3 rounded-2xl" />
                  </div>
                  <div className="flex justify-end">
                    <Skeleton className="h-12 w-1/2 rounded-2xl" />
                  </div>
                  <div className="flex gap-3">
                    <Skeleton variant="circular" className="w-7 h-7 shrink-0" />
                    <Skeleton className="h-20 w-3/4 rounded-2xl" />
                  </div>
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:bg-accent/15 dark:text-accent flex items-center justify-center">
                    <Scale className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h4 className="font-heading text-sm font-bold text-foreground">
                    Welcome to your case interview
                  </h4>
                  <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
                    Our assistant is preparing the first clarifying questions regarding your matter.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isAssistant =
                    msg.role === "ASSISTANT" || msg.role === "AI" || msg.role === "SYSTEM";
                  return (
                    <div
                      key={msg.id}
                      className={cn("flex gap-3", isAssistant ? "justify-start" : "justify-end")}
                    >
                      {isAssistant && (
                        <div className="w-7 h-7 rounded-full bg-primary text-accent flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 shadow-2xs">
                          AI
                        </div>
                      )}
                      <div
                        className={cn(
                          "max-w-[85%] sm:max-w-[76%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-2xs",
                          isAssistant
                            ? "bg-muted/55 border border-border text-foreground rounded-tl-sm"
                            : "bg-primary text-primary-foreground rounded-tr-sm font-medium"
                        )}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        <div
                          className={cn(
                            "mt-1.5 text-[10px] text-right tabular-nums opacity-70",
                            isAssistant ? "text-muted-foreground" : "text-primary-foreground"
                          )}
                        >
                          {formatDateTime(msg.createdAt)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {sendMessageMutation.isPending && (
                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary text-accent flex items-center justify-center text-[10px] font-bold shrink-0">
                    AI
                  </div>
                  <div className="bg-muted/55 border border-border rounded-2xl px-4 py-3 text-xs text-muted-foreground flex items-center gap-2 rounded-tl-sm">
                    <span className="w-2 h-2 rounded-full bg-accent animate-ping" />
                    <span>Analyzing your response and preparing next question…</span>
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Input Area */}
            {!isCompleted ? (
              <div className="p-4 border-t border-border bg-muted/25 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REPLIES.map((chip, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setInputText((prev) => (prev ? `${prev} ${chip}` : chip))}
                      className="text-[11px] px-2.5 py-1 rounded-full border border-border bg-card hover:border-accent/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSendMessage} className="space-y-2">
                  <div className="flex items-end gap-2">
                    <Textarea
                      rows={2}
                      placeholder="Type your response with dates, ₹ amounts, and names (Enter to send, Shift+Enter for new line)..."
                      className="min-h-[56px] max-h-36 resize-y text-xs"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={sendMessageMutation.isPending}
                    />

                    <div className="flex flex-col gap-1.5 shrink-0">
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSpeechLang((l) => (l === "en-IN" ? "hi-IN" : "en-IN"))}
                          title="Switch speech input language"
                          leftIcon={<Languages className="w-3.5 h-3.5" />}
                        >
                          {speechLang === "en-IN" ? "EN" : "HI"}
                        </Button>
                        <Button
                          type="button"
                          variant={isRecording ? "destructive" : "outline"}
                          size="icon-sm"
                          onClick={toggleSpeechRecognition}
                          aria-label={isRecording ? "Stop recording" : `Dictate (${speechLang})`}
                          title={isRecording ? "Stop recording" : `Dictate (${speechLang})`}
                        >
                          {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        </Button>
                      </div>
                      <Button
                        type="submit"
                        variant="default"
                        size="sm"
                        disabled={!inputText.trim() || sendMessageMutation.isPending}
                        isLoading={sendMessageMutation.isPending}
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                      >
                        Send
                      </Button>
                    </div>
                  </div>
                </form>
              </div>
            ) : (
              <div className="p-4 border-t border-border bg-muted/30 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>
                  Intake interview concluded. You can still add supplementary factual notes anytime.
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowSupplementDialog(true)}
                  className="shrink-0"
                >
                  Add Note
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Rail: Live Intake Completeness Checklist (4 cols) */}
        <Card className="lg:col-span-4">
          <CardHeader
            className="pb-3"
            action={
              <Badge variant={metCount >= 4 ? "success" : "secondary"} size="sm" dot>
                {metCount} / {intakeSignals.length} covered
              </Badge>
            }
          >
            <CardTitle className="text-sm">Intake Readiness</CardTitle>
            <CardDescription className="text-[11px]">
              Covering these 5 pillars produces a stronger statutory analysis and court dossier.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div
              role="progressbar"
              aria-valuenow={metCount}
              aria-valuemin={0}
              aria-valuemax={intakeSignals.length}
              aria-label="Intake readiness progress"
              className="w-full h-2 rounded-full bg-muted overflow-hidden"
            >
              <div
                className="h-full bg-emerald-500 transition-all duration-300 rounded-full"
                style={{ width: `${(metCount / intakeSignals.length) * 100}%` }}
              />
            </div>

            <div className="space-y-2 pt-1">
              {intakeSignals.map((sig, i) => (
                <div
                  key={i}
                  className={cn(
                    "p-2.5 rounded-lg border text-xs flex items-center gap-2.5 transition-colors",
                    sig.met
                      ? "border-emerald-500/30 bg-emerald-500/8 text-foreground"
                      : "border-border/70 bg-muted/25 text-muted-foreground"
                  )}
                >
                  {sig.met ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-muted-foreground/50 shrink-0" aria-hidden="true" />
                  )}
                  <span className={sig.met ? "font-medium" : ""}>{sig.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Confirmation Dialog to Conclude Interview */}
      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent onClose={() => setShowCompleteDialog(false)}>
          <DialogHeader>
            <DialogTitle>Conclude & Compile Intake Statement?</DialogTitle>
            <DialogDescription>
              Our legal AI will synthesize your interview answers into a formal, structured citizen statement with dates, opposing claims, and monetary figures.
            </DialogDescription>
          </DialogHeader>

          <div className="p-3.5 rounded-xl bg-accent/10 border border-accent/25 text-xs text-foreground space-y-1.5">
            <span className="font-bold flex items-center gap-1.5 text-accent">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> What happens next:
            </span>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>Formal Citizen Statement record generated and persisted</li>
              <li>Case transitions to Evidence Collection & Statutory Analysis</li>
              <li>You can still add supplementary notes and edit timeline events anytime</li>
            </ul>
          </div>

          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setShowCompleteDialog(false)}>
              Keep Chatting
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={() => completeInterviewMutation.mutate()}
              isLoading={completeInterviewMutation.isPending}
            >
              Compile Formal Statement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Supplementary Statement Modal */}
      <Dialog open={showSupplementDialog} onOpenChange={setShowSupplementDialog}>
        <DialogContent onClose={() => setShowSupplementDialog(false)}>
          <DialogHeader>
            <DialogTitle>Add Supplementary Statement / Correction</DialogTitle>
            <DialogDescription>
              Record additional facts, exact dates, or clarifications that occurred after your initial intake interview.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={5}
            label="Supplementary Facts"
            placeholder="State the additional facts or correction clearly (minimum 5 characters)..."
            value={supplementText}
            onChange={(e) => setSupplementText(e.target.value)}
            hint="Persisted alongside your compiled statement for advocate review."
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSupplementDialog(false)}>
              Cancel
            </Button>
            <Button
              disabled={supplementText.trim().length < 5}
              isLoading={addSupplementMutation.isPending}
              onClick={() => addSupplementMutation.mutate(supplementText.trim())}
            >
              Save Statement
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
