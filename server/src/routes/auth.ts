import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { SignJWT } from "jose";
import { authenticate } from "../middleware/authenticate.js";
import { sendSuccess, sendError } from "../utils/response.js";
import { getJwtSigningSecret } from "../services/auth/tokenVerifier.js";

export const authRouter = Router();

function getRolePermissions(role: string): string[] {
  switch (role) {
    case "CITIZEN":
      return [
        "CASE_CREATE",
        "CASE_READ_OWN",
        "EVIDENCE_UPLOAD",
        "TIMELINE_VERIFY",
        "PACKET_GENERATE",
        "LAWYER_DISCOVERY",
        "CONSULTATION_CREATE",
        "GRANT_MANAGE",
      ];
    case "LAWYER":
      return [
        "LAWYER_PROFILE_MANAGE",
        "CONSULTATION_MANAGE",
        "SHARED_CASE_READ",
        "COMMENT_CREATE",
        "ACTION_PLAN_MANAGE",
      ];
    case "ADMIN":
      return [
        "LAWYER_VERIFICATION_MANAGE",
        "USER_MANAGE",
        "CASE_METADATA_READ",
        "AUDIT_LOG_READ",
        "PLATFORM_SETTINGS_MANAGE",
      ];
    default:
      return [];
  }
}

/**
 * POST /api/v1/auth/demo-login
 * Issues a cryptographically signed HS256 session JWT for email/sandbox/verified-OAuth login
 */
authRouter.post("/demo-login", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const rawRole = typeof req.body?.role === "string" ? req.body.role.toUpperCase() : "CITIZEN";
    const role = rawRole === "LAWYER" || rawRole === "ADMIN" ? rawRole : "CITIZEN";

    if (!email) {
      return sendError(res, "VALIDATION_ERROR", "Email is required", 400);
    }

    const emailHash = Buffer.from(email).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
    const sub = `np_${role.toLowerCase()}_${emailHash || Date.now().toString().slice(-4)}`;
    const secret = new TextEncoder().encode(getJwtSigningSecret());

    const token = await new SignJWT({
      sub,
      email,
      name: name || email.split("@")[0] || "User",
      role,
      metadata: req.body?.metadata && typeof req.body.metadata === "object" ? req.body.metadata : { role },
    })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setIssuedAt()
      .setExpirationTime("7d")
      .sign(secret);

    return sendSuccess(res, { token }, "Session token issued");
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/auth/me
 * Returns currently authenticated user context, application role, and permissions
 */
authRouter.get("/me", authenticate, (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const permissions = getRolePermissions(user.role);

    const data: Record<string, any> = {
      id: user.id,
      authUserId: user.authUserId,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      profileImage: user.profileImage,
      role: user.role,
      isActive: user.isActive,
      profileComplete: Boolean(user.fullName && user.email),
      permissions,
      createdAt: user.createdAt,
    };

    if (user.role === "LAWYER" && user.lawyerProfile) {
      data.lawyerProfile = {
        id: user.lawyerProfile.id,
        barCouncilNumber: user.lawyerProfile.barCouncilNumber,
        stateBarCouncil: user.lawyerProfile.stateBarCouncil,
        verificationStatus: user.lawyerProfile.verificationStatus,
        isListed: user.lawyerProfile.isListed,
        isAvailable: user.lawyerProfile.isAvailable,
      };
    }

    return sendSuccess(res, data, "User profile retrieved successfully");
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/google-url
 * Returns Google OAuth authorization URL via Neon Better Auth
 */
authRouter.post("/google-url", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const role = (req.body?.role as string) || "CITIZEN";
    const name = (req.body?.name as string) || "";
    const email = (req.body?.email as string) || "";
    let callbackURL = (req.body?.callbackURL as string) || "http://localhost:8000/auth/callback";

    // Ensure role and any provided identity are preserved in callbackURL
    if (!callbackURL.includes("role=")) {
      const sep = callbackURL.includes("?") ? "&" : "?";
      callbackURL = `${callbackURL}${sep}role=${encodeURIComponent(role)}`;
    }
    if (name && !callbackURL.includes("name=")) {
      callbackURL = `${callbackURL}&name=${encodeURIComponent(name)}`;
    }
    if (email && !callbackURL.includes("email=")) {
      callbackURL = `${callbackURL}&email=${encodeURIComponent(email)}`;
    }

    if (process.env.AUTH_URL) {
      try {
        const response = await fetch(`${process.env.AUTH_URL}/sign-in/social`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "google",
            callbackURL,
          }),
        });

        if (response.ok) {
          const data: any = await response.json();
          if (data?.url) {
            return sendSuccess(res, { url: data.url, redirect: true }, "Google OAuth URL generated successfully");
          }
        }
      } catch {
        // Fall through to fallback
      }
    }

    // Fallback if Neon Auth service is offline or in mock dev mode
    const sep = callbackURL.includes("?") ? "&" : "?";
    return sendSuccess(
      res,
      {
        url: `${callbackURL}${sep}demo=google_${role.toLowerCase()}`,
        redirect: false,
      },
      "Demo Google OAuth fallback URL"
    );
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/auth/google-session
 * Server-side proxy to resolve Neon Better Auth session (supports neon_auth_session_verifier when 3rd-party cookies are blocked)
 */
authRouter.post("/google-session", async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!process.env.AUTH_URL) {
      return sendSuccess(res, { user: null }, "AUTH_URL not configured");
    }

    const verifier = typeof req.body?.verifier === "string" ? req.body.verifier.trim() : "";
    const authBase = process.env.AUTH_URL.replace(/\/+$/, "");
    const url = verifier
      ? `${authBase}/get-session?neon_auth_session_verifier=${encodeURIComponent(verifier)}`
      : `${authBase}/get-session`;

    const headers: Record<string, string> = {};
    if (req.headers.cookie) {
      headers.cookie = req.headers.cookie;
    }

    const response = await fetch(url, { method: "GET", headers });
    if (!response.ok) {
      return sendSuccess(res, { user: null }, "No active OAuth session");
    }

    const data: any = await response.json();
    const sessionUser = data?.user || data?.data?.user || null;
    return sendSuccess(res, { user: sessionUser }, "OAuth session checked");
  } catch (err) {
    next(err);
  }
});

async function proxyNeonAuthEmail(req: Request, path: string, body: Record<string, unknown>) {
  if (!process.env.AUTH_URL) {
    return { ok: false, status: 503, data: { message: "AUTH_URL is not configured on server" } };
  }
  const authBase = process.env.AUTH_URL.replace(/\/+$/, "");
  const origin =
    (typeof req.headers.origin === "string" && req.headers.origin) ||
    `${req.protocol}://${req.get("host") || "localhost:8000"}`;

  const response = await fetch(`${authBase}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
    },
    body: JSON.stringify(body),
  });

  const data: any = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

authRouter.post("/email/sign-up", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name, callbackURL } = req.body || {};
    const result = await proxyNeonAuthEmail(req, "/sign-up/email", { email, password, name, callbackURL });
    if (!result.ok) {
      const msg = result.data?.message || result.data?.error?.message || "Email registration failed.";
      return sendError(res, result.data?.code || "AUTH_ERROR", msg, result.status);
    }
    return sendSuccess(res, result.data, "Registration processed");
  } catch (err) {
    next(err);
  }
});

authRouter.post("/email/sign-in", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, callbackURL } = req.body || {};
    const result = await proxyNeonAuthEmail(req, "/sign-in/email", { email, password, callbackURL });
    if (!result.ok) {
      const msg = result.data?.message || result.data?.error?.message || "Invalid email or password.";
      return sendError(res, result.data?.code || "UNAUTHORIZED", msg, result.status);
    }
    return sendSuccess(res, result.data, "Signed in with Neon Auth");
  } catch (err) {
    next(err);
  }
});

authRouter.post("/email/verify-otp", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp } = req.body || {};
    const result = await proxyNeonAuthEmail(req, "/email-otp/verify-email", { email, otp });
    if (!result.ok) {
      const msg = result.data?.message || result.data?.error?.message || "Invalid or expired verification code.";
      return sendError(res, result.data?.code || "VALIDATION_ERROR", msg, result.status);
    }
    return sendSuccess(res, result.data, "Email verified");
  } catch (err) {
    next(err);
  }
});

authRouter.post("/email/send-otp", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, type } = req.body || {};
    const result = await proxyNeonAuthEmail(req, "/email-otp/send-verification-otp", {
      email,
      type: type || "email-verification",
    });
    if (!result.ok) {
      const msg = result.data?.message || result.data?.error?.message || "Failed to send verification code.";
      return sendError(res, result.data?.code || "AUTH_ERROR", msg, result.status);
    }
    return sendSuccess(res, result.data, "Verification code sent");
  } catch (err) {
    next(err);
  }
});

authRouter.post("/email/reset-password", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp, password } = req.body || {};
    const result = await proxyNeonAuthEmail(req, "/email-otp/reset-password", { email, otp, password });
    if (!result.ok) {
      const msg = result.data?.message || result.data?.error?.message || "Invalid or expired reset code.";
      return sendError(res, result.data?.code || "VALIDATION_ERROR", msg, result.status);
    }
    return sendSuccess(res, result.data, "Password reset successfully");
  } catch (err) {
    next(err);
  }
});
