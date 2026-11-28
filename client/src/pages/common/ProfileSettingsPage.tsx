import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Camera,
  Trash2,
  User as UserIcon,
  Mail,
  ShieldCheck,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  Save,
  Award,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/apiClient";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { ImageCropDialog } from "../../components/ui/ImageCropDialog";
import { INDIAN_STATES_UTS, INDIAN_STATE_CITIES } from "../../lib/indianLocations";
import { capitalizeNameInput, formatPersonName, validatePersonName } from "../../lib/utils";

interface PracticeArea {
  id: string;
  name: string;
  slug: string;
}

function extractIndianDigits(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  const withoutPrefix = trimmed.startsWith("+91") ? trimmed.slice(3) : trimmed;
  return withoutPrefix.replace(/\D/g, "").slice(0, 10);
}

export function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phoneDigits, setPhoneDigits] = useState(() => extractIndianDigits(user?.phone));
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropFileName, setCropFileName] = useState<string>("avatar.jpg");

  // Lawyer chamber fields (only active when user.role === "LAWYER")
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [isCustomCity, setIsCustomCity] = useState(false);
  const [experienceYears, setExperienceYears] = useState(0);
  const [bio, setBio] = useState("");
  const [languagesText, setLanguagesText] = useState("English, Hindi");
  const [consultationOnline, setConsultationOnline] = useState(true);
  const [consultationInPerson, setConsultationInPerson] = useState(false);
  const [selectedAreaIds, setSelectedAreaIds] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      setFullName(formatPersonName(user.fullName || ""));
      setPhoneDigits(extractIndianDigits(user.phone));
    }
  }, [user]);

  const { data: lawyerProfile } = useQuery<any>({
    queryKey: ["lawyer-my-profile-settings", user?.id],
    enabled: user?.role === "LAWYER",
    queryFn: async () => {
      try {
        const res = await api.get<any>("/lawyers/me/profile");
        return res.data;
      } catch {
        return null;
      }
    },
  });

  const { data: practiceAreas = [] } = useQuery<PracticeArea[]>({
    queryKey: ["public-practice-areas"],
    enabled: user?.role === "LAWYER",
    queryFn: async () => (await api.get<PracticeArea[]>("/categories/practice-areas")).data || [],
  });

  useEffect(() => {
    if (lawyerProfile) {
      const st = lawyerProfile.state || "";
      const ct = lawyerProfile.city || "";
      setStateName(st);
      setCity(ct);
      if (st && ct) {
        const list = INDIAN_STATE_CITIES[st] || [];
        setIsCustomCity(!list.includes(ct));
      }
      setExperienceYears(lawyerProfile.experienceYears ?? 0);
      setBio(lawyerProfile.bio || "");
      setLanguagesText(
        Array.isArray(lawyerProfile.languages) && lawyerProfile.languages.length > 0
          ? lawyerProfile.languages.join(", ")
          : "English, Hindi"
      );
      setConsultationOnline(lawyerProfile.consultationOnline ?? true);
      setConsultationInPerson(lawyerProfile.consultationInPerson ?? false);
      setSelectedAreaIds(
        (lawyerProfile.practiceAreas || []).map((pa: any) => pa.practiceAreaId || pa.practiceArea?.id).filter(Boolean)
      );
    }
  }, [lawyerProfile]);

  const showSuccess = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  // Avatar Upload Mutation
  const uploadAvatarMutation = useMutation({
    mutationFn: async (file: File) => {
      setErrorMsg(null);
      if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
        throw new Error("Please choose a PNG, JPG, or WEBP image.");
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Profile picture must be under 5 MB.");
      }
      const res = await api.post("/users/me/avatar", file, {
        headers: { "Content-Type": file.type },
      });
      return res.data;
    },
    onSuccess: async () => {
      await refreshUser();
      setCropDialogOpen(false);
      if (cropImageSrc) {
        URL.revokeObjectURL(cropImageSrc);
        setCropImageSrc(null);
      }
      showSuccess("Profile picture cropped and updated.");
    },
    onError: (err: any) => setErrorMsg(err?.message || "Failed to upload profile photo."),
  });

  const removeAvatarMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null);
      return (await api.delete("/users/me/avatar")).data;
    },
    onSuccess: async () => {
      await refreshUser();
      showSuccess("Profile picture removed.");
    },
    onError: (err: any) => setErrorMsg(err?.message || "Failed to remove profile photo."),
  });

  // Save Generic Personal Info
  const savePersonalMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null);
      const formattedName = formatPersonName(fullName);
      const nameErr = validatePersonName(formattedName);
      if (nameErr) {
        throw new Error(nameErr);
      }
      if (phoneDigits.length > 0 && phoneDigits.length !== 10) {
        throw new Error("Phone number must be exactly 10 digits.");
      }
      setFullName(formattedName);
      return (
        await api.patch("/users/me", {
          fullName: formattedName,
          phone: phoneDigits.length === 10 ? `+91 ${phoneDigits}` : "",
        })
      ).data;
    },
    onSuccess: async () => {
      await refreshUser();
      showSuccess("Personal details saved.");
    },
    onError: (err: any) => setErrorMsg(err?.message || "Failed to save personal details."),
  });

  // Save Lawyer Chamber Details
  const saveLawyerMutation = useMutation({
    mutationFn: async () => {
      setErrorMsg(null);
      if (!lawyerProfile) {
        throw new Error("Complete Bar Verification onboarding first before editing chamber details.");
      }
      const languages = languagesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      return (
        await api.post("/lawyers/me/profile", {
          barCouncilNumber: lawyerProfile.barCouncilNumber,
          stateBarCouncil: lawyerProfile.stateBarCouncil,
          enrollmentYear: lawyerProfile.enrollmentYear,
          experienceYears: Number(experienceYears) || 0,
          city: city.trim(),
          state: stateName.trim(),
          bio: bio.trim() || undefined,
          languages: languages.length > 0 ? languages : ["English"],
          consultationOnline,
          consultationInPerson,
          practiceAreaIds: selectedAreaIds,
        })
      ).data;
    },
    onSuccess: async () => {
      await refreshUser();
      showSuccess("Advocate directory & chamber profile updated.");
    },
    onError: (err: any) => setErrorMsg(err?.message || "Failed to update advocate profile."),
  });

  const initials = (user?.fullName || user?.email || "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const availableCities = stateName ? INDIAN_STATE_CITIES[stateName] || [] : [];
  const selectClassName =
    "w-full h-10 px-3 rounded-lg border border-input bg-card text-foreground text-sm shadow-2xs transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="space-y-1">
        <Badge variant="accent" size="sm" dot>
          Account &amp; Identity
        </Badge>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
          Profile &amp; Settings
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Manage your profile photograph, contact details, and {user?.role === "LAWYER" ? "Advocate Directory presence" : "workspace identity"}.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-xs font-medium flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Profile Photo Card */}
      <Card>
        <CardHeader bordered>
          <CardTitle className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-accent" /> Profile Photograph
          </CardTitle>
          <CardDescription>
            Upload a clear portrait photo (PNG, JPG, or WEBP up to 5 MB). Stored privately in encrypted S3 storage.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 rounded-2xl border border-border bg-secondary flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
              {user?.profileImage ? (
                <img
                  src={user.profileImage}
                  alt={user.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-heading text-xl font-extrabold text-secondary-foreground">
                  {initials}
                </span>
              )}
            </div>
            <div className="space-y-1">
              <p className="font-heading font-bold text-sm text-foreground">{user?.fullName}</p>
              <div className="flex items-center gap-2">
                <Badge variant="outline" size="sm">
                  {user?.role}
                </Badge>
                <span className="text-xs text-muted-foreground">{user?.email}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
                    setErrorMsg("Please choose a PNG, JPG, or WEBP image.");
                  } else if (file.size > 10 * 1024 * 1024) {
                    setErrorMsg("Source image must be under 10 MB.");
                  } else {
                    setErrorMsg(null);
                    if (cropImageSrc) URL.revokeObjectURL(cropImageSrc);
                    setCropImageSrc(URL.createObjectURL(file));
                    setCropFileName(file.name);
                    setCropDialogOpen(true);
                  }
                }
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="default"
              size="sm"
              leftIcon={<Camera className="w-3.5 h-3.5" />}
              isLoading={uploadAvatarMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              {user?.profileImage ? "Change Photo" : "Upload Photo"}
            </Button>
            {user?.profileImage && (
              <Button
                type="button"
                variant="destructive-outline"
                size="sm"
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                isLoading={removeAvatarMutation.isPending}
                onClick={() => removeAvatarMutation.mutate()}
              >
                Remove
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Generic Personal Details Card */}
      <Card>
        <CardHeader bordered>
          <CardTitle className="flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-accent" /> Personal Details
          </CardTitle>
          <CardDescription>
            Your display name and contact phone number used across dossiers and consultations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              savePersonalMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                required
                leftIcon={<UserIcon />}
                value={fullName}
                onChange={(e) => setFullName(capitalizeNameInput(e.target.value))}
                onBlur={() => setFullName((prev) => formatPersonName(prev))}
                placeholder="Enter your full legal name"
                error={fullName.trim().length > 0 ? validatePersonName(fullName) : undefined}
                hint="Auto-capitalized; letters, spaces, periods, hyphens, and apostrophes only"
              />
              <Input
                label="Phone Number (India +91)"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                leftIcon={<span className="text-xs font-bold text-foreground not-italic">+91</span>}
                className="pl-11 tabular-nums"
                value={phoneDigits}
                onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="9876543210"
                error={
                  phoneDigits.length > 0 && phoneDigits.length !== 10
                    ? "Enter exactly 10 digits"
                    : undefined
                }
                hint="10-digit Indian mobile number with +91 prefix"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Registered Email"
                leftIcon={<Mail />}
                value={user?.email || ""}
                readOnly
                hint="Email address is bound to your login identity."
              />
              <Input
                label="Workspace Role"
                leftIcon={<ShieldCheck />}
                value={user?.role || ""}
                readOnly
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                leftIcon={<Save className="w-3.5 h-3.5" />}
                disabled={
                  Boolean(validatePersonName(fullName)) ||
                  (phoneDigits.length > 0 && phoneDigits.length !== 10)
                }
                isLoading={savePersonalMutation.isPending}
              >
                Save Personal Details
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Advocate Chamber & Directory Profile (Lawyers Only) */}
      {user?.role === "LAWYER" && (
        <Card>
          <CardHeader
            bordered
            action={
              <Link to="/lawyer/onboarding">
                <Button variant="outline" size="xs" leftIcon={<Award className="w-3.5 h-3.5" />}>
                  Bar Certificates
                </Button>
              </Link>
            }
          >
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Advocate Chamber &amp; Directory Profile
            </CardTitle>
            <CardDescription>
              Keep your jurisdiction, languages, bio, and practice specializations updated for citizens in the Advocate Directory.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!lawyerProfile ? (
              <div className="p-6 rounded-xl border border-dashed border-border bg-muted/25 text-center space-y-3">
                <p className="text-xs text-muted-foreground">
                  Your Bar Council profile has not been initialized yet. Complete onboarding to list yourself in the directory.
                </p>
                <Link to="/lawyer/onboarding">
                  <Button size="sm">Complete Bar Onboarding</Button>
                </Link>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveLawyerMutation.mutate();
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-foreground">
                      State / UT <span className="text-destructive">*</span>
                    </label>
                    <select
                      aria-label="State or Union Territory"
                      className={selectClassName}
                      value={stateName}
                      onChange={(e) => {
                        setStateName(e.target.value);
                        setCity("");
                        setIsCustomCity(false);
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
                    <label className="block text-xs font-semibold text-foreground">
                      City / Court Jurisdiction <span className="text-destructive">*</span>
                    </label>
                    {isCustomCity ? (
                      <div className="flex gap-2">
                        <Input
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Enter city name"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setIsCustomCity(false);
                            setCity("");
                          }}
                        >
                          List
                        </Button>
                      </div>
                    ) : (
                      <select
                        aria-label="City"
                        className={selectClassName}
                        value={city}
                        disabled={!stateName}
                        onChange={(e) => {
                          if (e.target.value === "__OTHER__") {
                            setIsCustomCity(true);
                            setCity("");
                          } else {
                            setCity(e.target.value);
                          }
                        }}
                      >
                        <option value="">Select City</option>
                        {availableCities.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                        {stateName && <option value="__OTHER__">Other (Enter City)</option>}
                      </select>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Years of Practice"
                    type="number"
                    min={0}
                    max={70}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(parseInt(e.target.value, 10) || 0)}
                  />
                  <Input
                    label="Languages Spoken"
                    value={languagesText}
                    onChange={(e) => setLanguagesText(e.target.value)}
                    placeholder="English, Hindi, Marathi"
                    hint="Comma-separated list"
                  />
                </div>

                <Textarea
                  label="Professional Bio"
                  rows={4}
                  showCount
                  maxLength={2000}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Summarize your courtroom experience, High Court / District Court appearances, and core dispute focus..."
                />

                {practiceAreas.length > 0 && (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-foreground">
                      Practice Areas
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3.5 rounded-xl border border-border bg-muted/25">
                      {practiceAreas.map((pa) => {
                        const checked = selectedAreaIds.includes(pa.id);
                        return (
                          <label key={pa.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedAreaIds((prev) =>
                                  checked ? prev.filter((id) => id !== pa.id) : [...prev, pa.id]
                                )
                              }
                              className="rounded border-input accent-accent"
                            />
                            <span>{pa.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-6 p-3.5 rounded-xl border border-border bg-muted/25">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consultationOnline}
                      onChange={(e) => setConsultationOnline(e.target.checked)}
                      className="rounded border-input accent-accent"
                    />
                    <span>Available for Online Video Consultations</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consultationInPerson}
                      onChange={(e) => setConsultationInPerson(e.target.checked)}
                      className="rounded border-input accent-accent"
                    />
                    <span>Available for In-Person Chamber Meetings</span>
                  </label>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    leftIcon={<Save className="w-3.5 h-3.5" />}
                    disabled={!city.trim() || !stateName.trim()}
                    isLoading={saveLawyerMutation.isPending}
                  >
                    Save Chamber Profile
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <ImageCropDialog
        open={cropDialogOpen}
        imageSrc={cropImageSrc}
        fileName={cropFileName}
        isUploading={uploadAvatarMutation.isPending}
        onOpenChange={(open) => {
          setCropDialogOpen(open);
          if (!open && cropImageSrc) {
            URL.revokeObjectURL(cropImageSrc);
            setCropImageSrc(null);
          }
        }}
        onConfirm={(croppedFile) => uploadAvatarMutation.mutate(croppedFile)}
      />
    </div>
  );
}
