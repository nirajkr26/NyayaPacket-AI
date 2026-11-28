import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Scale,
  ShoppingBag,
  Home,
  Briefcase,
  ShieldAlert,
  Coins,
  HeartHandshake,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  UserPlus,
  Trash2,
  Calendar,
  MapPin,
  Sparkles,
  AlertCircle,
  RotateCcw,
  Pencil,
} from "lucide-react";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { Badge } from "../../components/ui/Badge";
import { Skeleton } from "../../components/ui/Skeleton";
import { cn } from "../../lib/utils";
import { INDIAN_STATES_UTS, INDIAN_STATE_CITIES } from "../../lib/indianLocations";

interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
}

interface PartyInput {
  name: string;
  relationship: string;
  organization: string;
  contactInfo: string;
  description: string;
}

type CasePriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

const DRAFT_STORAGE_KEY = "nyayapacket_case_draft_v1";

const PRIORITY_OPTIONS: Array<{
  value: CasePriority;
  label: string;
  hint: string;
  tone: string;
}> = [
  {
    value: "NORMAL",
    label: "Normal",
    hint: "Standard dispute timeline",
    tone: "border-border hover:border-primary/40",
  },
  {
    value: "HIGH",
    label: "High",
    hint: "Active financial loss or notice received",
    tone: "border-amber-500/30 bg-amber-500/5 hover:border-amber-500/60",
  },
  {
    value: "URGENT",
    label: "Urgent",
    hint: "Statutory deadline (e.g. Sec 138 15-day notice, eviction, fraud)",
    tone: "border-red-500/30 bg-red-500/5 hover:border-red-500/60",
  },
  {
    value: "LOW",
    label: "Low",
    hint: "Exploratory / preventive documentation",
    tone: "border-border hover:border-primary/40",
  },
];

const CATEGORY_ICONS: Record<string, any> = {
  consumer: ShoppingBag,
  tenancy: Home,
  tenant: Home,
  employment: Briefcase,
  wages: Briefcase,
  cyber: ShieldAlert,
  financial: Coins,
  civil: Coins,
  family: HeartHandshake,
  default: Scale,
};

const DEFAULT_PARTY: PartyInput = {
  name: "",
  relationship: "Opposing Party",
  organization: "",
  contactInfo: "",
  description: "",
};

export function CreateCaseWizard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get("category");

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);

  // Form State
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<CasePriority>("NORMAL");
  const [incidentDate, setIncidentDate] = useState("");
  const [city, setCity] = useState("");
  const [isCustomCity, setIsCustomCity] = useState(false);
  const [state, setState] = useState("");
  const [description, setDescription] = useState("");
  const [parties, setParties] = useState<PartyInput[]>([{ ...DEFAULT_PARTY }]);

  const todayISO = new Date().toISOString().split("T")[0];

  // Restore draft on mount (unless URL forces a fresh category and no title was typed)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft && (draft.title || draft.description || draft.selectedCategoryId)) {
          if (draft.selectedCategoryId) setSelectedCategoryId(draft.selectedCategoryId);
          if (draft.title) setTitle(draft.title);
          if (draft.priority) setPriority(draft.priority);
          if (draft.incidentDate) setIncidentDate(draft.incidentDate);
          if (draft.city) setCity(draft.city);
          if (draft.state) setState(draft.state);
          if (draft.description) setDescription(draft.description);
          if (Array.isArray(draft.parties) && draft.parties.length > 0) setParties(draft.parties);
          setDraftRestored(true);
        }
      }
    } catch {
      // Ignore malformed draft
    }
  }, []);

  // Auto-save draft
  useEffect(() => {
    const hasContent =
      selectedCategoryId || title.trim() || description.trim() || parties.some((p) => p.name.trim());
    if (!hasContent) return;
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          selectedCategoryId,
          title,
          priority,
          incidentDate,
          city,
          state,
          description,
          parties,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedCategoryId, title, priority, incidentDate, city, state, description, parties]);

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setSelectedCategoryId("");
    setTitle("");
    setPriority("NORMAL");
    setIncidentDate("");
    setCity("");
    setState("");
    setDescription("");
    setParties([{ ...DEFAULT_PARTY }]);
    setCurrentStep(1);
    setDraftRestored(false);
    setError(null);
  };

  // Fetch active categories
  const { data: categories, isLoading: categoriesLoading } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await api.get<Category[]>("/categories");
      return res.data || [];
    },
  });

  useEffect(() => {
    if (categoryParam && categories && categories.length > 0) {
      const normalized = categoryParam.toLowerCase();
      const match = categories.find(
        (c) =>
          c.slug.toLowerCase() === normalized ||
          c.slug.toLowerCase().includes(normalized) ||
          normalized.includes(c.slug.toLowerCase()) ||
          c.name.toLowerCase().includes(normalized)
      );
      if (match && !selectedCategoryId) {
        setSelectedCategoryId(match.id);
        setCurrentStep(2);
      }
    }
  }, [categoryParam, categories, selectedCategoryId]);

  const getCategoryIcon = (slug: string) => {
    for (const [key, icon] of Object.entries(CATEGORY_ICONS)) {
      if (slug.toLowerCase().includes(key)) return icon;
    }
    return CATEGORY_ICONS.default;
  };

  const handleAddParty = () => {
    setParties([
      ...parties,
      {
        name: "",
        relationship: "Witness / Third Party",
        organization: "",
        contactInfo: "",
        description: "",
      },
    ]);
  };

  const handleRemoveParty = (index: number) => {
    if (parties.length === 1) return;
    setParties(parties.filter((_, i) => i !== index));
  };

  const handlePartyChange = (index: number, field: keyof PartyInput, value: string) => {
    const updated = [...parties];
    updated[index] = { ...updated[index], [field]: value };
    setParties(updated);
  };

  const validateStep = (step: number): boolean => {
    setError(null);
    if (step === 1) {
      if (!selectedCategoryId) {
        setError("Please choose a dispute category to proceed.");
        return false;
      }
    } else if (step === 2) {
      if (!title.trim() || title.trim().length < 5) {
        setError("Please enter a descriptive matter title (at least 5 characters).");
        return false;
      }
      if (incidentDate && incidentDate > todayISO) {
        setError("Incident date cannot be in the future.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) return;
    setCurrentStep((prev) => Math.min(4, prev + 1));
  };

  const handleSubmit = async () => {
    if (!validateStep(1) || !validateStep(2)) return;
    setIsSubmitting(true);
    setError(null);

    const validParties = parties.filter((p) => p.name.trim().length > 0);

    try {
      const res = await api.post("/cases", {
        categoryId: selectedCategoryId,
        title: title.trim(),
        priority,
        description: description.trim() || undefined,
        incidentDate: incidentDate || undefined,
        city: city.trim() || undefined,
        state: state.trim() || undefined,
        parties: validParties.length > 0 ? validParties : undefined,
      });

      localStorage.removeItem(DRAFT_STORAGE_KEY);
      queryClient.invalidateQueries({ queryKey: ["citizen-cases"] });
      queryClient.invalidateQueries({ queryKey: ["citizen-stats"] });

      const newCaseId = res.data?.id;
      if (newCaseId) {
        navigate(`/dashboard/cases/${newCaseId}`);
      } else {
        navigate("/dashboard");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to create case matter");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedCategory = categories?.find((c) => c.id === selectedCategoryId);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Draft Restored Banner */}
      {draftRestored && (
        <div className="px-4 py-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-center justify-between gap-3 text-xs">
          <span className="text-foreground font-medium">
            Draft restored automatically from your last session.
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearDraft}
            className="h-7 px-2.5 text-xs gap-1 text-amber-700 dark:text-amber-300"
          >
            <RotateCcw className="w-3 h-3" /> Discard Draft
          </Button>
        </div>
      )}

      {/* Clickable Stepper Progress */}
      <div className="p-4 rounded-xl border border-border bg-card flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 sm:gap-5 text-xs font-semibold flex-wrap">
          {[
            { step: 1, label: "Category" },
            { step: 2, label: "Dispute Details" },
            { step: 3, label: "Involved Parties" },
            { step: 4, label: "Review & Launch" },
          ].map((s) => {
            const canJump = s.step < currentStep || (s.step === 2 && !!selectedCategoryId);
            return (
              <button
                key={s.step}
                type="button"
                disabled={!canJump && s.step !== currentStep}
                onClick={() => canJump && setCurrentStep(s.step)}
                className={cn(
                  "flex items-center gap-2 transition-opacity",
                  canJump ? "cursor-pointer hover:opacity-80" : "cursor-default",
                  currentStep === s.step
                    ? "text-primary"
                    : currentStep > s.step
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              >
                <div
                  className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
                    currentStep === s.step
                      ? "bg-primary text-primary-foreground"
                      : currentStep > s.step
                      ? "bg-emerald-600 text-white"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {currentStep > s.step ? "✓" : s.step}
                </div>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>

        <Badge variant="secondary" className="text-xs shrink-0">
          Step {currentStep} / 4
        </Badge>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: CATEGORY SELECTION */}
      {currentStep === 1 && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-foreground">Select Dispute Category</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Choose the legal domain that best matches your grievance. This configures statutory mapping and AI intake questions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {categoriesLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[...Array(6)].map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(categories || []).map((cat) => {
                  const Icon = getCategoryIcon(cat.slug);
                  const isSelected = selectedCategoryId === cat.id;
                  return (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={cn(
                        "p-4 rounded-xl border text-left cursor-pointer transition-all duration-150 flex items-start gap-3.5",
                        isSelected
                          ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary"
                          : "border-border hover:border-primary/50 hover:bg-muted/30"
                      )}
                    >
                      <div
                        className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
                          isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                        )}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-foreground">{cat.name}</h4>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                        </div>
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                          {cat.description || "Structured legal intake and dossier generation."}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-border">
              <Button onClick={handleNext} disabled={!selectedCategoryId} className="gap-2">
                Continue to Dispute Details <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: DISPUTE DETAILS */}
      {currentStep === 2 && (
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <Badge variant="accent">{selectedCategory?.name}</Badge>
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="text-xs text-primary hover:underline font-medium"
              >
                Change Category
              </button>
            </div>
            <CardTitle className="text-xl font-bold text-foreground">Dispute Overview & Jurisdiction</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Provide core facts and urgency. You will build the full chronological narrative and upload evidence next.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Matter Title *</label>
                <span className="text-[10px] text-muted-foreground">{title.length}/200</span>
              </div>
              <Input
                placeholder="e.g. Unfair Security Deposit Deduction by Landlord at Indiranagar"
                value={title}
                maxLength={200}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Be specific (include item, service, or nature of dispute — minimum 5 characters).
              </p>
            </div>

            {/* Urgency / Priority */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">Urgency / Priority Level</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PRIORITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPriority(opt.value)}
                    className={cn(
                      "p-3 rounded-xl border text-left transition-all",
                      opt.tone,
                      priority === opt.value ? "ring-2 ring-primary border-primary" : "opacity-80 hover:opacity-100"
                    )}
                  >
                    <p className="text-xs font-bold text-foreground">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5 leading-snug">{opt.hint}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-muted-foreground" /> Incident Date
                </label>
                <Input
                  type="date"
                  max={todayISO}
                  value={incidentDate}
                  onChange={(e) => setIncidentDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">State / UT</label>
                <select
                  aria-label="State or Union Territory"
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  value={state}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setState(nextState);
                    const validCities = INDIAN_STATE_CITIES[nextState] || [];
                    setIsCustomCity(false);
                    setCity(validCities[0] || "");
                  }}
                >
                  <option value="">Select State / UT</option>
                  {INDIAN_STATES_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-muted-foreground" /> City / Forum
                </label>
                <select
                  aria-label="City or Legal Forum"
                  disabled={!state}
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 disabled:cursor-not-allowed"
                  value={isCustomCity || (state && city && !(INDIAN_STATE_CITIES[state] || []).includes(city)) ? "__OTHER__" : city}
                  onChange={(e) => {
                    if (e.target.value === "__OTHER__") {
                      setIsCustomCity(true);
                      setCity("");
                    } else {
                      setIsCustomCity(false);
                      setCity(e.target.value);
                    }
                  }}
                >
                  {!state ? (
                    <option value="">Select State first</option>
                  ) : (
                    <>
                      <option value="">Select City</option>
                      {(INDIAN_STATE_CITIES[state] || []).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__OTHER__">Other (Enter City)</option>
                    </>
                  )}
                </select>
                {(isCustomCity || (state && city && !(INDIAN_STATE_CITIES[state] || []).includes(city))) && (
                  <Input
                    placeholder="Type your city or town name..."
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1.5"
                    autoFocus
                  />
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Initial Statement (Optional)</label>
                <span className="text-[10px] text-muted-foreground">{description.length}/5000</span>
              </div>
              <Textarea
                placeholder="Briefly state what occurred, approximate financial loss (₹), notices sent, and the relief you seek..."
                rows={4}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <Button variant="outline" onClick={() => setCurrentStep(1)} className="gap-2">
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button onClick={handleNext} disabled={!title.trim() || title.trim().length < 5} className="gap-2">
                Continue to Involved Parties <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: INVOLVED PARTIES */}
      {currentStep === 3 && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-xl font-bold text-foreground">Involved Parties</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Add the opposing person, company, landlord, employer, or key witnesses. You can add or edit parties later inside the case workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {parties.map((party, index) => (
              <div
                key={index}
                className="p-4 rounded-xl border border-border bg-muted/20 space-y-3 relative group"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                    <span>Party #{index + 1}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {party.relationship}
                    </Badge>
                  </h4>
                  {parties.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-destructive hover:bg-destructive/10"
                      onClick={() => handleRemoveParty(index)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-foreground">Party Name / Entity</label>
                    <Input
                      placeholder="e.g. ABC Developers Pvt. Ltd. or Rajesh Sharma"
                      value={party.name}
                      onChange={(e) => handlePartyChange(index, "name", e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-foreground">Role / Relationship</label>
                    <select
                      aria-label="Party Role / Relationship"
                      className="w-full h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      value={party.relationship}
                      onChange={(e) => handlePartyChange(index, "relationship", e.target.value)}
                    >
                      <option value="Opposing Party">Opposing Party</option>
                      <option value="Landlord">Landlord</option>
                      <option value="Tenant">Tenant</option>
                      <option value="Employer">Employer</option>
                      <option value="Vendor / Merchant">Vendor / Merchant</option>
                      <option value="Bank / Financial Institution">Bank / Financial Institution</option>
                      <option value="Witness / Third Party">Witness / Third Party</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-foreground">Organization / Branch</label>
                    <Input
                      placeholder="Company or Entity Name"
                      value={party.organization}
                      onChange={(e) => handlePartyChange(index, "organization", e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-foreground">Contact Info (Phone / Email)</label>
                    <Input
                      placeholder="Phone number or official email"
                      value={party.contactInfo}
                      onChange={(e) => handlePartyChange(index, "contactInfo", e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-foreground">Context / Involvement Note</label>
                  <Input
                    placeholder="e.g. Service manager who rejected warranty claim on 18 Oct"
                    value={party.description}
                    onChange={(e) => handlePartyChange(index, "description", e.target.value)}
                  />
                </div>
              </div>
            ))}

            <Button
              variant="outline"
              size="sm"
              className="w-full border-dashed border-border gap-1.5 text-xs"
              onClick={handleAddParty}
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Another Involved Party
            </Button>

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <Button variant="outline" onClick={() => setCurrentStep(2)} className="gap-2">
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button onClick={handleNext} className="gap-2">
                Review & Confirm <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4: REVIEW & LAUNCH */}
      {currentStep === 4 && (
        <Card className="border-border bg-card">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <Badge variant="accent">Ready to Initialize</Badge>
            </div>
            <CardTitle className="text-xl font-bold text-foreground">Review & Start AI Intake</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Confirm your matter summary. Once created, you can immediately begin your guided AI legal interview and upload supporting evidence.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Structured Summary Card */}
            <div className="p-4 rounded-xl bg-muted/40 border border-border/80 space-y-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-border/60">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Matter Category
                  </span>
                  <p className="text-sm font-bold text-foreground">{selectedCategory?.name}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setCurrentStep(1)} className="h-7 text-xs gap-1">
                  <Pencil className="w-3 h-3" /> Edit
                </Button>
              </div>

              <div className="space-y-2 pb-3 border-b border-border/60">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Dispute Details & Urgency
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setCurrentStep(2)} className="h-7 text-xs gap-1">
                    <Pencil className="w-3 h-3" /> Edit
                  </Button>
                </div>
                <p className="text-sm font-semibold text-foreground">{title}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant={priority === "URGENT" ? "destructive" : priority === "HIGH" ? "warning" : "secondary"}>
                    Priority: {priority}
                  </Badge>
                  <Badge variant="outline">
                    {city ? `${city}${state ? `, ${state}` : ""}` : state || "Jurisdiction unspecified"}
                  </Badge>
                  {incidentDate && <Badge variant="outline">Incident: {incidentDate}</Badge>}
                </div>
                {description && (
                  <p className="text-xs text-muted-foreground leading-relaxed pt-1">{description}</p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Involved Parties ({parties.filter((p) => p.name.trim()).length})
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => setCurrentStep(3)} className="h-7 text-xs gap-1">
                    <Pencil className="w-3 h-3" /> Edit
                  </Button>
                </div>
                {parties.filter((p) => p.name.trim()).length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">No opposing parties added yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {parties
                      .filter((p) => p.name.trim())
                      .map((p, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs py-1 px-2.5">
                          {p.name} ({p.relationship})
                        </Badge>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {/* Zero-Trust Notice */}
            <div className="p-3.5 rounded-lg bg-primary/5 border border-primary/20 text-xs text-muted-foreground flex items-start gap-2.5">
              <Scale className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span>
                By initiating this case, an isolated cryptographic ledger and private S3 vault will be allocated. No third parties or advocates can inspect your evidence until you explicitly grant access.
              </span>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <Button variant="outline" onClick={() => setCurrentStep(3)} className="gap-2">
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button
                variant="default"
                onClick={handleSubmit}
                isLoading={isSubmitting}
                className="gap-2 font-bold shadow-md"
              >
                Launch AI Intake Interview <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
