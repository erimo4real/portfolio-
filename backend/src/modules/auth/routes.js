// Authentication routes module
// Handles login, logout, password reset, and session verification
import express from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { login, requestPasswordReset, resetPassword, googleLogin } from "./service.js";
import { getAdminById } from "./repository.js";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { requireAdmin, extractToken } from "../../middleware/auth.js";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";

const isProduction = () => process.env.NODE_ENV === "production";
const frontendUrl = () => (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
const googleCallbackUrl = () =>
  process.env.GOOGLE_CALLBACK_URL || "http://localhost:4000/api/auth/google/callback";
const isGoogleConfigured = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

function authCookieOptions(maxAge) {
  const prod = isProduction();
  const options = {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? "none" : "lax",
    path: "/"
  };
  if (maxAge) options.maxAge = maxAge;
  return options;
}

if (isGoogleConfigured()) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: googleCallbackUrl()
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const result = await googleLogin(profile);
      return done(null, result);
    } catch {
      // Unauthorised Google accounts fall through to failureRedirect
      return done(null, false);
    }
  }));
}

// Export authentication router
export const authRouter = express.Router();

const identifierSchema = z.string().trim().min(3).refine(
  val => (val.includes("@") && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) || /^\+?[\d\s\-()]{7,}$/.test(val),
  { message: "Identifier must be a valid email or phone number" }
);

const loginBody = z.object({
  identifier: identifierSchema,
  password: z.string().min(6),
  rememberMe: z.boolean().optional()
});

// POST /login - Authenticate admin user
// Validates credentials and sets auth cookie
// rememberMe=true: 7-day cookie, rememberMe=false: session cookie
authRouter.post("/login", validate(loginBody), async (req, res, next) => {
  try {
    const { identifier, password, rememberMe } = req.body;
    const result = await login(identifier, password, rememberMe);

    res.cookie("auth_token", result.token, authCookieOptions(rememberMe ? 7 * 24 * 60 * 60 * 1000 : undefined));

    res.json({ success: true, admin: result.admin });
  } catch (err) {
    next(err);
  }
});

const registerBody = z.object({
  identifier: identifierSchema,
  password: z.string().min(8),
  name: z.string().min(1).optional()
});

// Admin-only: create another admin account
authRouter.post("/register", requireAdmin, validate(registerBody), async (req, res, next) => {
  try {
    const { identifier, password, name } = req.body;
    const { registerAdmin } = await import("./service.js");
    const admin = await registerAdmin(identifier, password, name);
    res.json({ success: true, admin });
  } catch (err) {
    next(err);
  }
});

const forgotPasswordBody = z.object({
  identifier: identifierSchema
});

// POST /forgot-password - Send password reset email
// Always returns the same message so accounts cannot be enumerated
authRouter.post("/forgot-password", validate(forgotPasswordBody), async (req, res, next) => {
  try {
    const result = await requestPasswordReset(req.body.identifier);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const resetPasswordBody = z.object({
  token: z.string().min(1),
  password: z.string().min(8)
});

// POST /reset-password - Update user password
authRouter.post("/reset-password", validate(resetPasswordBody), async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const result = await resetPassword(token, password);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /me - Verify current session (cookie or Bearer token)
authRouter.get("/me", async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return res.json({ isAuthenticated: false });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== "admin" || !decoded.sub) {
      return res.json({ isAuthenticated: false });
    }

    const admin = await getAdminById(decoded.sub);
    if (!admin) return res.json({ isAuthenticated: false });

    if ((admin.tokenVersion || 0) !== (decoded.tv || 0)) {
      return res.json({ isAuthenticated: false });
    }

    res.json({
      isAuthenticated: true,
      admin: { id: admin.id, name: admin.name, email: admin.email }
    });
  } catch {
    // Token invalid/expired - not authenticated
    res.json({ isAuthenticated: false });
  }
});

authRouter.post("/logout", (req, res) => {
  res.clearCookie("auth_token", authCookieOptions());
  res.json({ success: true });
});

// GET /google - Get Google OAuth URL with a signed state cookie
authRouter.get("/google", (req, res) => {
  if (!isGoogleConfigured()) {
    return res.status(503).json({ error: "Google OAuth not configured" });
  }

  const state = crypto.randomBytes(24).toString("hex");
  res.cookie("oauth_state", state, authCookieOptions(10 * 60 * 1000));

  const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(process.env.GOOGLE_CLIENT_ID)}` +
    `&redirect_uri=${encodeURIComponent(googleCallbackUrl())}` +
    `&response_type=code` +
    `&scope=${encodeURIComponent("openid profile email")}` +
    `&state=${state}` +
    `&access_type=offline`;

  res.json({ url: googleAuthUrl });
});

// GET /google/callback - Handle Google OAuth callback
authRouter.get("/google/callback",
  (req, res, next) => {
    if (!isGoogleConfigured()) {
      return res.redirect(`${frontendUrl()}/admin/login?error=google_not_configured`);
    }
    // Verify the OAuth state matches the cookie set in GET /google
    const cookieState = req.cookies?.oauth_state;
    if (!cookieState || !req.query.state || req.query.state !== cookieState) {
      return res.redirect(`${frontendUrl()}/admin/login?error=google_state_mismatch`);
    }
    res.clearCookie("oauth_state", authCookieOptions());
    next();
  },
  passport.authenticate("google", {
    session: false,
    failureRedirect: `${frontendUrl()}/admin/login?error=google_auth_failed`
  }),
  async (req, res) => {
    try {
      const result = req.user;
      if (!result?.token) {
        return res.redirect(`${frontendUrl()}/admin/login?error=google_auth_failed`);
      }
      res.cookie("auth_token", result.token, authCookieOptions(7 * 24 * 60 * 60 * 1000));
      res.redirect(`${frontendUrl()}/admin`);
    } catch {
      res.redirect(`${frontendUrl()}/admin/login?error=google_auth_failed`);
    }
  }
);
