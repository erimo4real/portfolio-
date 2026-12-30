// Authentication service module
// Contains business logic for login, password reset, and admin management
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { findAdminByEmailOrPhone, findAdminByGoogleId, findAdminByEmail, createAdmin, updateAdminGoogleId, findAdminByResetTokenHash, updateAdminResetToken, updateAdminPassword } from "./repository.js";
import { sendPasswordResetEmail } from "../../lib/email.js";

// Login function - validates credentials and generates JWT token
// Parameters: identifier (email or phone), password, rememberMe (boolean)
// rememberMe=true: 7-day token, rememberMe=false: 1-hour token
// Returns: JWT token and admin info
function signAdminToken(admin, expiresIn) {
  return jwt.sign(
    { sub: admin.id, role: "admin", tv: admin.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { expiresIn }
  );
}

export async function login(identifier, password, rememberMe) {
  // Find admin by email or phone (emails are matched case-insensitively)
  const admin = await findAdminByEmailOrPhone(identifier);
  // Google-only accounts have no password hash; treat them like bad credentials
  if (!admin || !admin.passwordHash) {
    throw Object.assign(new Error("Invalid credentials"), { status: 401 });
  }
  // Compare provided password with stored hash
  const ok = await bcrypt.compare(password, admin.passwordHash);
  if (!ok) throw Object.assign(new Error("Invalid credentials"), { status: 401 });
  const expiresIn = rememberMe ? "7d" : "1h";
  const token = signAdminToken(admin, expiresIn);
  // Return token and sanitized admin data
  return {
    token,
    admin: { id: admin.id, email: admin.email, phone: admin.phone, name: admin.name || "" }
  };
}

export async function requestPasswordReset(identifier) {
  const admin = await findAdminByEmailOrPhone(identifier);
  if (!admin) {
    return { message: "If an account exists, a reset link has been sent" };
  }
  
  let resetEmail = null;
  const isEmailInput = identifier.includes("@");
  
  if (isEmailInput) {
    resetEmail = identifier;
  } else {
    if (!admin.email) {
      return { message: "If an account exists, a reset link has been sent" };
    }
    resetEmail = admin.email;
  }
  
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiry = new Date(Date.now() + 15 * 60 * 1000);
  
  await updateAdminResetToken(admin.id, tokenHash, expiry);
  const emailSent = await sendPasswordResetEmail(resetEmail, rawToken);
  if (!emailSent) {
    const { logger } = await import("../../middleware/error.js");
    logger.warn({ resetEmail }, "Password reset email failed to send");
  }
  
  return { message: "If an account exists, a reset link has been sent" };
}

export async function resetPassword(rawToken, newPassword) {
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const admin = await findAdminByResetTokenHash(tokenHash);
  
  if (!admin) {
    throw Object.assign(new Error("Invalid or expired reset token"), { status: 400 });
  }
  
  const hash = await bcrypt.hash(newPassword, 10);
  // Clears the reset token and bumps tokenVersion in one atomic update
  await updateAdminPassword(admin.id, hash);
  
  return { message: "Password reset successful" };
}

// Bootstrap admin - creates initial admin account if none exists
// Parameters: identifier (email or phone), password
// Returns: created or existing admin
export async function bootstrapAdmin(identifier, password) {
  // Hash password for storage
  const hash = await bcrypt.hash(password, 10);
  const existing = await findAdminByEmailOrPhone(identifier);
  if (existing) {
    // Operator explicitly passed a new password: apply it and invalidate old sessions
    return updateAdminPassword(existing.id, hash);
  }
  let email = undefined;
  let phone = undefined;
  // Determine if identifier is email or phone
  if (identifier.includes("@")) email = identifier;
  else phone = identifier;
  // Create new admin account
  return createAdmin({ email, phone, passwordHash: hash });
}

// Register new admin - allows email or phone
export async function registerAdmin(identifier, password, name) {
  // Check if admin already exists
  const existing = await findAdminByEmailOrPhone(identifier);
  if (existing) {
    throw Object.assign(new Error("An account with this email or phone already exists"), { status: 400 });
  }
  
  // Hash password
  const hash = await bcrypt.hash(password, 10);
  
  // Determine if identifier is email or phone
  let email = undefined;
  let phone = undefined;
  if (identifier.includes("@")) {
    email = identifier;
  } else {
    phone = identifier;
  }
  
  // Create new admin account (handle a concurrent duplicate cleanly)
  try {
    const admin = await createAdmin({ email, phone, name, passwordHash: hash });
    return { id: admin.id, email: admin.email, phone: admin.phone, name: admin.name };
  } catch (err) {
    if (err?.code === 11000) {
      throw Object.assign(new Error("An account with this email or phone already exists"), { status: 400 });
    }
    throw err;
  }
}

export async function googleLogin(profile) {
  const { googleId, emails, photos } = profile;
  const email = emails?.[0]?.value;
  const avatar = photos?.[0]?.value;

  // Only existing admins may sign in with Google. Never auto-create an admin
  // from an arbitrary Google account.
  let admin = await findAdminByGoogleId(googleId);

  if (admin) {
    if (avatar && admin.avatar !== avatar) {
      admin.avatar = avatar;
      await admin.save();
    }
  } else if (email) {
    const existingByEmail = await findAdminByEmail(email);
    if (existingByEmail) {
      // Google has verified the email belongs to this person, so link the account.
      admin = await updateAdminGoogleId(existingByEmail.id, googleId, avatar);
    }
  }

  if (!admin) {
    throw Object.assign(new Error("This Google account is not authorised to sign in"), { status: 403 });
  }

  const token = signAdminToken(admin, "7d");

  return {
    token,
    admin: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      avatar: admin.avatar
    }
  };
}
