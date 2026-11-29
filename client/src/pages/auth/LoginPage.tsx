import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Scale,
  ArrowRight,
  ShieldCheck,
  User,
  Briefcase,
  ShieldAlert,
  Lock,
  FileCheck2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { useAuth, type UserRole } from "../../context/AuthContext";
import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/Tabs";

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

export function LoginPage() {
  const {
    loginWithMockRole,
    signInWithEmail,
    verifyEmailOtp,
    resendVerificationOtp,
    sendPasswordResetOtp,
    resetPasswordWithOtp,
    loginWithGoogle,
    isAuthenticated,
    user,
    isLoading,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedRole, setSelectedRole] = useState<UserRole>("CITIZEN");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isEmailLoading, setIsEmailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showResetMode, setShowResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetOtp, setResetOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  React.useEffect(() => {
    if (isAuthenticated && user) {
      const from = (location.state as any)?.from?.pathname as string | undefined;
      const isRoleAllowedFrom =
        !!from &&
        from !== "/unauthorized" &&
        ((user.role === "ADMIN" && from.startsWith("/admin")) ||
          (user.role === "LAWYER" && from.startsWith("/lawyer")) ||
          (user.role === "CITIZEN" && !from.startsWith("/admin") && !from.startsWith("/lawyer")));

      if (isRoleAllowedFrom) {
        navigate(from, { replace: true });
      } else if (user.role === "ADMIN") {
        navigate("/admin/dashboard", { replace: true });
      } else if (user.role === "LAWYER") {
        navigate("/lawyer/dashboard", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate, location]);

  const handleDemoLogin = async (role: UserRole) => {
    setError(null);
    setDemoLoadingRole(role);
    try {
      await loginWithMockRole(role);
    } catch (err: any) {
      setError(err?.message || "Failed to log in with demo account");
    } finally {
      setDemoLoadingRole(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      await loginWithGoogle(selectedRole);
    } catch (err: any) {
      setError(err?.message || "Failed to initiate Google Sign In");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleStandardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError("Please enter both email address and password.");
      return;
    }
    setIsEmailLoading(true);
    setInfoMsg(null);
    try {
      await signInWithEmail({
        role: selectedRole,
        email: email.trim().toLowerCase(),
        password,
      });
    } catch (err: any) {
      const msg = err?.message || "Failed to sign in with provided credentials";
      setError(msg);
      if (/verif/i.test(msg)) {
        setNeedsVerification(true);
      }
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const cleanOtp = otpCode.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }
    setIsEmailLoading(true);
    try {
      await verifyEmailOtp({
        role: selectedRole,
        email: email.trim().toLowerCase(),
        otp: cleanOtp,
      });
    } catch (err: any) {
      setError(err?.message || "Invalid or expired verification code.");
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleSendLoginOtp = async () => {
    setError(null);
    setInfoMsg(null);
    try {
      await resendVerificationOtp(email.trim().toLowerCase());
      setInfoMsg(`Verification code sent to ${email.trim().toLowerCase()}.`);
    } catch (err: any) {
      setError(err?.message || "Failed to send verification code.");
    }
  };

  const handleSendResetCode = async () => {
    setError(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }
    setIsEmailLoading(true);
    try {
      await sendPasswordResetOtp(email.trim().toLowerCase());
      setResetSent(true);
      setInfoMsg(`Password reset code sent to ${email.trim().toLowerCase()}.`);
    } catch (err: any) {
      setError(err?.message || "Failed to send password reset code.");
    } finally {
      setIsEmailLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (resetOtp.replace(/\D/g, "").length !== 6) {
      setError("Please enter the 6-digit reset code.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    setIsEmailLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      await resetPasswordWithOtp({
        email: cleanEmail,
        otp: resetOtp.replace(/\D/g, ""),
        newPassword,
      });
      await signInWithEmail({
        role: selectedRole,
        email: cleanEmail,
        password: newPassword,
      });
    } catch (err: any) {
      setError(err?.message || "Failed to reset password.");
    } finally {
      setIsEmailLoading(false);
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
            <span>DPDP Zero-Trust Legal Vault</span>
          </div>

          <h2 className="font-serif-display text-4xl font-semibold leading-tight text-white">
            Structured evidence. <br />
            <span className="text-amber-400 italic">Court-ready clarity.</span>
          </h2>

          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Access your private legal workspace to organize dispute chronologies, index OCR-verified documents, and consult Bar Council accredited advocates.
          </p>
        </div>

        <div className="relative z-10 space-y-4 pt-8 border-t border-slate-800">
          <div className="flex items-start gap-3">
            <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-white">Strict Citizen Ownership</p>
              <p className="text-[11px] text-slate-400">
                No advocate or admin can inspect your evidence without an explicit scoped Access Grant.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <FileCheck2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-white">SHA-256 Tamper-Evident Dossiers</p>
              <p className="text-[11px] text-slate-400">
                Every compiled PDF packet carries a cryptographic digest and verified source provenance.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5">
            <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground mb-2">
              <Scale className="w-4 h-4 text-accent" /> NyayaPacket AI
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Sign in to your workspace
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Select your portal role and sign in with Google or email credentials.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Role Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground block">Portal Role</label>
            <Tabs value={selectedRole} onValueChange={(v) => setSelectedRole(v as UserRole)}>
              <TabsList className="grid grid-cols-3 w-full">
                <TabsTrigger value="CITIZEN" className="text-xs gap-1.5">
                  <User className="w-3.5 h-3.5" /> Citizen
                </TabsTrigger>
                <TabsTrigger value="LAWYER" className="text-xs gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" /> Advocate
                </TabsTrigger>
                <TabsTrigger value="ADMIN" className="text-xs gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> Admin
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Google OAuth */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-11 font-semibold gap-2.5"
            onClick={handleGoogleSignIn}
            isLoading={isGoogleLoading}
          >
            <GoogleIcon className="w-4 h-4" />
            <span>Continue with Google ({selectedRole.toLowerCase()})</span>
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-border" />
            <span className="flex-shrink mx-3 text-[10px] uppercase tracking-wider font-bold text-muted-foreground">
              Or email credentials
            </span>
            <div className="flex-grow border-t border-border" />
          </div>

          <form onSubmit={handleStandardSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setShowResetMode((v) => !v);
                    setError(null);
                    setInfoMsg(null);
                  }}
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  {showResetMode ? "Back to Sign In" : "Forgot password?"}
                </button>
              </div>
              {!showResetMode && (
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="text-muted-foreground hover:text-foreground p-1"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                  required
                />
              )}
            </div>
            {!showResetMode && (
              <Button
                type="submit"
                className="w-full h-11 font-bold"
                isLoading={isEmailLoading || isLoading}
              >
                Sign In <ArrowRight className="w-4 h-4" />
              </Button>
            )}
          </form>

          {showResetMode && (
            <form onSubmit={handleResetPasswordSubmit} className="p-4 rounded-xl border border-border bg-muted/30 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-foreground">Reset Password via Email Code</p>
                <button
                  type="button"
                  onClick={handleSendResetCode}
                  disabled={isEmailLoading}
                  className="text-[11px] font-semibold text-primary hover:underline disabled:opacity-50"
                >
                  {resetSent ? "Resend Code" : "Send Reset Code"}
                </button>
              </div>
              {infoMsg && <p className="text-[11px] text-emerald-600 dark:text-emerald-400">{infoMsg}</p>}
              {resetSent && (
                <>
                  <Input
                    label="6-Digit Reset Code"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    className="font-mono text-center tracking-widest"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    required
                  />
                  <Input
                    label="New Password (min 8 chars)"
                    type="password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" className="w-full font-bold" isLoading={isEmailLoading}>
                    Reset Password &amp; Sign In
                  </Button>
                </>
              )}
            </form>
          )}

          {needsVerification && (
            <form onSubmit={handleVerifyLoginOtp} className="p-4 rounded-xl border border-border bg-muted/30 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-foreground">Verify Email Code</p>
                <button
                  type="button"
                  onClick={handleSendLoginOtp}
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  Send / Resend Code
                </button>
              </div>
              {infoMsg && <p className="text-[11px] text-emerald-600 dark:text-emerald-400">{infoMsg}</p>}
              <div className="flex gap-2">
                <Input
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  className="font-mono text-center tracking-widest"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
                <Button type="submit" size="sm" isLoading={isEmailLoading} className="shrink-0">
                  Verify
                </Button>
              </div>
            </form>
          )}

          {/* Instant Demo Access Bar */}
          <div className="pt-4 border-t border-border space-y-2.5">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Instant Sandbox Demo Access
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(["CITIZEN", "LAWYER", "ADMIN"] as const).map((role) => (
                <Button
                  key={role}
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="text-xs font-semibold"
                  isLoading={demoLoadingRole === role}
                  onClick={() => handleDemoLogin(role)}
                >
                  {role === "CITIZEN" ? "Citizen" : role === "LAWYER" ? "Advocate" : "Admin"}
                </Button>
              ))}
            </div>
          </div>

          <p className="text-xs text-center text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link to="/register" className="font-bold text-primary hover:underline">
              Create free account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
