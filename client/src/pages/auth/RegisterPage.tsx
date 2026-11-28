import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Scale,
  User,
  Briefcase,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuth, type UserRole } from "../../context/AuthContext";
import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/Tabs";
import { capitalizeNameInput, formatPersonName, validatePersonName } from "../../lib/utils";

function GoogleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.03h3.88c2.27-2.09 3.66-5.17 3.66-9.12z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.03c-1.07.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.24v3.13C3.26 21.41 7.34 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.58H1.24C.45 8.15 0 9.99 0 12s.45 3.85 1.24 5.42l4.04-3.13z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.59 1.24 6.58l4.04 3.13c.95-2.83 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

const STATE_BAR_COUNCILS = [
  "Bar Council of Delhi",
  "Bar Council of Maharashtra & Goa",
  "Bar Council of Karnataka",
  "Bar Council of Tamil Nadu & Puducherry",
  "Bar Council of Uttar Pradesh",
  "Bar Council of West Bengal",
  "Bar Council of Punjab & Haryana",
  "Bar Council of Gujarat",
  "Bar Council of Rajasthan",
];

export function RegisterPage() {
  const { loginWithCustomUser, loginWithGoogle, isAuthenticated, user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialRole = searchParams.get("role") === "LAWYER" ? "LAWYER" : "CITIZEN";
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [barCouncilNumber, setBarCouncilNumber] = useState("");
  const [stateBarCouncil, setStateBarCouncil] = useState(STATE_BAR_COUNCILS[0]);
  const [enrollmentYear, setEnrollmentYear] = useState(new Date().getFullYear().toString());
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("role") === "LAWYER") {
      setSelectedRole("LAWYER");
    }
  }, [searchParams]);

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === "ADMIN") navigate("/admin/dashboard", { replace: true });
      else if (user.role === "LAWYER") navigate("/lawyer/dashboard", { replace: true });
      else navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleGoogleSignUp = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      await loginWithGoogle(selectedRole, fullName.trim() || undefined, email.trim() || undefined);
    } catch (err: any) {
      setError(err?.message || "Failed to initiate Google Sign Up");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setError("Please fill out all required fields.");
      return;
    }

    const formattedName = formatPersonName(fullName);
    const nameErr = validatePersonName(formattedName);
    if (nameErr) {
      setError(nameErr);
      return;
    }

    if (selectedRole === "LAWYER" && !barCouncilNumber.trim()) {
      setError("Bar Council Number is required for legal practitioners.");
      return;
    }

    if (phone.length > 0 && phone.length !== 10) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }

    try {
      await loginWithCustomUser({
        role: selectedRole,
        name: formattedName,
        email: email.trim().toLowerCase(),
        phone: phone.length === 10 ? `+91 ${phone}` : undefined,
        barCouncilNumber: barCouncilNumber.trim() || undefined,
        stateBarCouncil: selectedRole === "LAWYER" ? stateBarCouncil : undefined,
        enrollmentYear: selectedRole === "LAWYER" ? parseInt(enrollmentYear, 10) : undefined,
      });
    } catch (err: any) {
      setError(err?.message || "Registration failed. Please try again.");
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] grid grid-cols-1 lg:grid-cols-12 bg-background">
      {/* Left Brand Authority Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-slate-950 text-slate-50 p-12 flex-col justify-between relative overflow-hidden border-r border-slate-800">
        <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

        <div className="relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Free Citizen Intake & Verified Advocate Network</span>
          </div>

          <h2 className="font-serif-display text-4xl font-semibold leading-tight text-white">
            Prepare your case <br />
            <span className="text-amber-400 italic">before step one.</span>
          </h2>

          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Whether you are a citizen organizing evidence for a consumer or tenancy dispute, or a Bar Council advocate reviewing structured briefs, NyayaPacket streamlines every stage.
          </p>
        </div>

        <div className="relative z-10 space-y-3 pt-8 border-t border-slate-800 text-xs text-slate-300">
          {[
            "Guided bilingual AI intake interview (English & Hindi)",
            "Cryptographic SHA-256 hashing on every uploaded exhibit",
            "Granular, revocable Access Grants for advocate consultations",
          ].map((item, idx) => (
            <div key={idx} className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right Registration Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground mb-2">
              <Scale className="w-4 h-4 text-accent" /> NyayaPacket AI
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Create your account
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Choose whether you are filing a matter as a Citizen or registering as a Practicing Advocate.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Tabs value={selectedRole} onValueChange={(v) => setSelectedRole(v as UserRole)}>
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="CITIZEN" className="text-xs gap-1.5">
                <User className="w-3.5 h-3.5" /> Citizen
              </TabsTrigger>
              <TabsTrigger value="LAWYER" className="text-xs gap-1.5">
                <Briefcase className="w-3.5 h-3.5" /> Practicing Advocate
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            type="button"
            variant="outline"
            className="w-full h-11 font-semibold gap-2.5"
            onClick={handleGoogleSignUp}
            isLoading={isGoogleLoading}
          >
            <GoogleIcon className="w-4 h-4" />
            <span>Sign Up with Google ({selectedRole === "LAWYER" ? "Advocate" : "Citizen"})</span>
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="flex-shrink mx-3 text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Or register with email
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name *"
              placeholder={selectedRole === "LAWYER" ? "Adv. Priya Nair" : "Niraj Kumar"}
              value={fullName}
              onChange={(e) => setFullName(capitalizeNameInput(e.target.value))}
              onBlur={() => setFullName((prev) => formatPersonName(prev))}
              error={fullName.trim().length > 0 ? validatePersonName(fullName) : undefined}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Email Address *"
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Phone (Optional, India +91)"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                leftIcon={<span className="text-xs font-bold text-foreground not-italic">+91</span>}
                className="pl-11 tabular-nums"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                error={phone.length > 0 && phone.length !== 10 ? "Enter exactly 10 digits" : undefined}
              />
            </div>

            <Input
              label="Password *"
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            {selectedRole === "LAWYER" && (
              <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-3">
                <p className="text-xs font-bold text-foreground">Bar Council Accreditation Details</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Bar Roll Number *"
                    placeholder="e.g. D/1234/2018"
                    value={barCouncilNumber}
                    onChange={(e) => setBarCouncilNumber(e.target.value)}
                    required
                  />
                  <Input
                    label="Enrollment Year"
                    type="number"
                    min={1950}
                    max={new Date().getFullYear()}
                    value={enrollmentYear}
                    onChange={(e) => setEnrollmentYear(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-foreground">State Bar Council</label>
                  <select
                    className="w-full h-10 px-3 rounded-lg border border-input bg-background text-foreground text-xs"
                    value={stateBarCouncil}
                    onChange={(e) => setStateBarCouncil(e.target.value)}
                  >
                    {STATE_BAR_COUNCILS.map((bc) => (
                      <option key={bc} value={bc}>
                        {bc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <Button type="submit" className="w-full h-11 font-bold" isLoading={isLoading}>
              Create Account <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <p className="text-xs text-center text-muted-foreground">
            Already registered?{" "}
            <Link to="/login" className="font-bold text-primary hover:underline">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
