import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "../lib/apiClient";

export type UserRole = "CITIZEN" | "LAWYER" | "ADMIN";

export interface User {
  id: string;
  authUserId: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
  isActive: boolean;
  profileImage?: string | null;
  lawyerProfile?: {
    id: string;
    barCouncilNumber: string;
    stateBarCouncil: string;
    enrollmentYear: number;
    experienceYears: number;
    verificationStatus: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
    isListed: boolean;
    isAvailable: boolean;
  } | null;
}

export interface UserCredentials {
  role: UserRole;
  name?: string;
  email?: string;
  phone?: string;
  barCouncilNumber?: string;
  stateBarCouncil?: string;
  enrollmentYear?: number;
  isRegistration?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  loginWithMockRole: (role: UserRole) => Promise<void>;
  loginWithCustomUser: (creds: UserCredentials) => Promise<void>;
  signUpWithEmail: (
    creds: UserCredentials & { password: string }
  ) => Promise<{ requiresVerification?: boolean; message?: string }>;
  verifyEmailOtp: (
    creds: UserCredentials & { otp: string }
  ) => Promise<void>;
  resendVerificationOtp: (email: string) => Promise<void>;
  sendPasswordResetOtp: (email: string) => Promise<void>;
  resetPasswordWithOtp: (creds: { email: string; otp: string; newPassword: string }) => Promise<void>;
  signInWithEmail: (creds: { email: string; password: string; role: UserRole }) => Promise<void>;
  loginWithGoogle: (role?: UserRole, customName?: string, customEmail?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("nyayapacket_token"));
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("nyayapacket_user");
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const hasToken = !!localStorage.getItem("nyayapacket_token");
    const hasUser = !!localStorage.getItem("nyayapacket_user");
    return hasToken && !hasUser;
  });

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem("nyayapacket_token", newToken);
    localStorage.setItem("nyayapacket_user", JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("nyayapacket_token");
    localStorage.removeItem("nyayapacket_user");
    localStorage.removeItem("nyayapacket_user_name");
    localStorage.removeItem("nyayapacket_auth_role");
    localStorage.removeItem("nyayapacket_auth_name");
    localStorage.removeItem("nyayapacket_auth_email");
  };

  const refreshUser = async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const res = await api.get<User>("/auth/me");
      if (res.data) {
        setUser(res.data);
        localStorage.setItem("nyayapacket_user", JSON.stringify(res.data));
      }
    } catch (err: any) {
      console.warn("Failed to refresh user profile:", err);
      if (err?.response?.status === 401 || err?.code === "UNAUTHORIZED") {
        localStorage.removeItem("nyayapacket_token");
        localStorage.removeItem("nyayapacket_user");
        setToken(null);
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Helper function to generate test tokens for seamless demo and pairing
  const toBase64Url = (str: string) =>
    btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

  // Flexible login supporting custom role, user name, and credentials
  const loginWithCustomUser = async (creds: UserCredentials) => {
    setIsLoading(true);
    try {
      const role = creds.role;
      const ts = Date.now().toString().slice(-4);
      
      let email = creds.email?.trim().toLowerCase();
      if (!email) {
        email = `user.${role.toLowerCase()}.${ts}@nyayapacket.in`;
      }

      // Generate a friendly name if not provided
      let name = creds.name?.trim();
      if (!name) {
        if (creds.email) {
          const localPart = creds.email.split("@")[0] || "";
          name = localPart
            .split(/[._-]/)
            .map((s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())
            .join(" ");
          if (role === "LAWYER" && !name.toLowerCase().startsWith("adv")) {
            name = `Adv. ${name}`;
          }
        } else {
          name =
            role === "ADMIN"
              ? "Platform Administrator"
              : role === "LAWYER"
              ? "Adv. Vikram Sharma"
              : "Rahul Sharma";
        }
      }

      const metadata = {
        role,
        phone: creds.phone,
        barCouncilNumber: creds.barCouncilNumber,
        stateBarCouncil: creds.stateBarCouncil,
        enrollmentYear: creds.enrollmentYear,
        ...(creds.isRegistration ? { isRegistration: true } : {}),
      };

      const tokenRes = await api.post<{ token: string }>("/auth/demo-login", {
        role,
        email,
        name,
        metadata,
      });

      const signedToken = tokenRes.data?.token;
      if (!signedToken) {
        throw new Error("Failed to obtain signed session token");
      }

      localStorage.setItem("nyayapacket_token", signedToken);
      localStorage.setItem("nyayapacket_auth_role", role);
      if (name) localStorage.setItem("nyayapacket_user_name", name);
      setToken(signedToken);

      // Call /api/v1/auth/me to provision user in Neon PostgreSQL with their designated role & name
      const res = await api.get<User>("/auth/me");
      if (res.data) {
        setUser(res.data);
        localStorage.setItem("nyayapacket_user", JSON.stringify(res.data));
        if (res.data.fullName) localStorage.setItem("nyayapacket_user_name", res.data.fullName);
      }
    } catch (err: any) {
      console.error("Failed custom user login:", err);
      logout();
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const signUpWithEmail = async (creds: UserCredentials & { password: string }) => {
    setIsLoading(true);
    try {
      const email = creds.email?.trim().toLowerCase() || "";
      const name = creds.name?.trim() || email.split("@")[0] || "User";
      const callbackURL = `${window.location.origin}/auth/callback?role=${encodeURIComponent(creds.role)}`;

      localStorage.setItem("nyayapacket_auth_role", creds.role);
      if (name) localStorage.setItem("nyayapacket_auth_name", name);
      if (email) localStorage.setItem("nyayapacket_auth_email", email);

      let data: any;
      try {
        const res = await api.post<any>("/auth/email/sign-up", {
          email,
          password: creds.password,
          name,
          callbackURL,
        });
        data = res.data || {};
      } catch (err: any) {
        const msg = err?.message || "Email registration failed.";
        if (/already exists/i.test(msg)) {
          throw new Error("An account with this email already exists. Please sign in or reset your password.");
        }
        throw new Error(msg);
      }

      // If Verify at Sign-up is enabled in Neon Auth, Better Auth sends a verification email and returns no session token
      if (!data?.token && data?.user && data.user.emailVerified === false) {
        return {
          requiresVerification: true,
          message: `Verification code sent to ${email} via Neon Auth. Please enter the 6-digit code from your email.`,
        };
      }

      await loginWithCustomUser({
        ...creds,
        email,
        name,
      });
      return { requiresVerification: false };
    } finally {
      setIsLoading(false);
    }
  };

  const verifyEmailOtp = async (creds: UserCredentials & { otp: string }) => {
    setIsLoading(true);
    try {
      const cleanEmail = creds.email?.trim().toLowerCase() || "";
      const res = await api.post<any>("/auth/email/verify-otp", {
        email: cleanEmail,
        otp: creds.otp.trim(),
      });
      const data = res.data || {};
      const authUser = data?.user || data?.data?.user;
      await loginWithCustomUser({
        ...creds,
        email: authUser?.email || cleanEmail,
        name: creds.name || authUser?.name,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resendVerificationOtp = async (email: string) => {
    await api.post("/auth/email/send-otp", {
      email: email.trim().toLowerCase(),
      type: "email-verification",
    });
  };

  const sendPasswordResetOtp = async (email: string) => {
    await api.post("/auth/email/send-otp", {
      email: email.trim().toLowerCase(),
      type: "forget-password",
    });
  };

  const resetPasswordWithOtp = async ({
    email,
    otp,
    newPassword,
  }: {
    email: string;
    otp: string;
    newPassword: string;
  }) => {
    await api.post("/auth/email/reset-password", {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
      password: newPassword,
    });
  };

  const signInWithEmail = async ({
    email,
    password,
    role,
  }: {
    email: string;
    password: string;
    role: UserRole;
  }) => {
    setIsLoading(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const callbackURL = `${window.location.origin}/auth/callback?role=${encodeURIComponent(role)}`;

      const res = await api.post<any>("/auth/email/sign-in", {
        email: cleanEmail,
        password,
        callbackURL,
      });
      const data = res.data || {};
      const authUser = data?.user || data?.data?.user;
      await loginWithCustomUser({
        role,
        email: authUser?.email || cleanEmail,
        name: authUser?.name,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Helper function for 1-click sandbox demo access
  const loginWithMockRole = async (role: UserRole) => {
    return loginWithCustomUser({
      role,
      name:
        role === "ADMIN"
          ? "Demo Administrator"
          : role === "LAWYER"
          ? "Adv. Vikram Sharma"
          : "Rahul Sharma",
      email:
        role === "ADMIN"
          ? "admin@nyayapacket.in"
          : role === "LAWYER"
          ? "vikram.sharma@nyayapacket.in"
          : "rahul.sharma@nyayapacket.in",
    });
  };

  const loginWithGoogle = async (role: UserRole = "CITIZEN", customName?: string, customEmail?: string) => {
    setIsLoading(true);
    try {
      localStorage.setItem("nyayapacket_auth_role", role);
      if (customName) localStorage.setItem("nyayapacket_auth_name", customName);
      if (customEmail) localStorage.setItem("nyayapacket_auth_email", customEmail);

      const callbackURL = `${window.location.origin}/auth/callback?role=${encodeURIComponent(role)}`;

      // Call Neon Better Auth directly from browser with credentials:"include" so the
      // __Secure-neon-auth.session_challenge cookie is stored in the browser for /get-session.
      const authBase = (
        import.meta.env.VITE_AUTH_URL ||
        "https://ep-empty-butterfly-b30wnp3m.neonauth.c-4.ap-southeast-1.aws.neon.tech/neondb/auth"
      ).replace(/\/+$/, "");

      try {
        const directRes = await fetch(`${authBase}/sign-in/social`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            provider: "google",
            callbackURL,
          }),
        });
        if (directRes.ok) {
          const directData = await directRes.json();
          if (directData?.url) {
            window.location.href = directData.url;
            return;
          }
        }
      } catch {
        // Fall through to backend /auth/google-url fallback
      }

      const res = await api.post<{ url: string; redirect: boolean }>("/auth/google-url", {
        callbackURL,
        role,
        name: customName,
        email: customEmail,
      });

      if (res.data?.url) {
        window.location.href = res.data.url;
        return;
      }
      throw new Error("No OAuth redirect URL returned from authentication provider");
    } catch (err) {
      console.warn("Neon Google Auth request failed:", err);
      if (customEmail) {
        await loginWithCustomUser({
          role,
          name: customName,
          email: customEmail,
        });
      } else {
        throw err;
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handleLogout = () => logout();
    window.addEventListener("auth:logout", handleLogout);
    return () => window.removeEventListener("auth:logout", handleLogout);
  }, []);

  useEffect(() => {
    refreshUser();
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        isLoading,
        login,
        logout,
        refreshUser,
        loginWithMockRole,
        loginWithCustomUser,
        signUpWithEmail,
        verifyEmailOtp,
        resendVerificationOtp,
        sendPasswordResetOtp,
        resetPasswordWithOtp,
        signInWithEmail,
        loginWithGoogle,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
