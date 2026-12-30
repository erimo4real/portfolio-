import nodemailer from "nodemailer";
import { logger } from "../middleware/error.js";

let transporter = null;
let verified = false;
let verifyWarned = false;

function smtpConfigured() {
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";
  if (!user || !pass) return false;
  if (/^(your-|replace|example)/i.test(user) || /^(your-|replace|example)/i.test(pass)) return false;
  return true;
}

async function getTransporter() {
  if (!smtpConfigured()) {
    if (!verifyWarned) {
      verifyWarned = true;
      logger.warn("SMTP is not configured (SMTP_USER / SMTP_PASS); password reset emails will not be sent.");
    }
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  if (!verified) {
    verified = true;
    try {
      await transporter.verify();
      logger.info("SMTP transporter verified successfully");
    } catch (verifyErr) {
      verified = false;
      logger.error({ err: verifyErr }, "SMTP transporter verification failed");
    }
  }

  return transporter;
}

export async function sendPasswordResetEmail(email, resetToken) {
  const resetUrl = `${(process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "")}/admin/reset-password?token=${resetToken}`;

  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.SMTP_USER || '"Portfolio Admin" <noreply@example.com>',
    to: email,
    subject: "Password Reset Request",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Password Reset Request</h2>
        <p>You requested a password reset for your portfolio admin account.</p>
        <p>Click the button below to reset your password:</p>
        <a href="${resetUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; margin: 16px 0;">Reset Password</a>
        <p>Or copy and paste this link: ${resetUrl}</p>
        <p>This link expires in 15 minutes.</p>
        <p>If you didn't request this, please ignore this email.</p>
      </div>
    `
  };

  try {
    const transport = await getTransporter();
    if (!transport) return false;
    const info = await transport.sendMail(mailOptions);
    logger.info({ messageId: info.messageId }, "Password reset email sent");
    return true;
  } catch (error) {
    logger.error({ err: error }, "Failed to send password reset email");
    return false;
  }
}
