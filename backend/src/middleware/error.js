import nodemailer from "nodemailer";
import pkg from "pino";
const logger = pkg({ level: process.env.LOG_LEVEL || "info" });

let errorEmailTransporter = null;
let emailWindowStart = 0;
let emailCount = 0;
const MAX_ERROR_EMAILS_PER_WINDOW = 5;
const EMAIL_WINDOW_MS = 60 * 1000;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripNewlines(value) {
  return String(value ?? "").replace(/[\r\n]+/g, " ");
}

function smtpConfigured() {
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";
  if (!user || !pass) return false;
  if (/^(your-|replace|example)/i.test(user) || /^(your-|replace|example)/i.test(pass)) return false;
  return true;
}

function getErrorEmailTransporter() {
  if (!errorEmailTransporter) {
    errorEmailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: process.env.SMTP_PORT || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }
  return errorEmailTransporter;
}

async function sendErrorEmail(err, req) {
  const to = process.env.ERROR_EMAIL_TO;
  const from = process.env.ERROR_EMAIL_FROM || process.env.SMTP_USER;

  if (!to || !smtpConfigured()) return;
  if (/^(your-|replace|example)/i.test(to)) return;

  // Rate limit alert emails so an error flood cannot exhaust the SMTP quota.
  const now = Date.now();
  if (now - emailWindowStart > EMAIL_WINDOW_MS) {
    emailWindowStart = now;
    emailCount = 0;
  }
  if (emailCount >= MAX_ERROR_EMAILS_PER_WINDOW) return;
  emailCount += 1;

  const timestamp = new Date().toISOString();
  const subject = stripNewlines(`Portfolio Error - ${err.message}`).slice(0, 200);

  const mailOptions = {
    from: `"Portfolio Error" <${from}>`,
    to,
    subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #fee; border: 2px solid red;">
        <h2 style="color: red;">Portfolio Error Alert</h2>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 8px; font-weight: bold;">Error:</td><td style="padding: 8px;">${escapeHtml(err.message)}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold;">URL:</td><td style="padding: 8px;">${escapeHtml(req.url)}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold;">Method:</td><td style="padding: 8px;">${escapeHtml(req.method)}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold;">Time:</td><td style="padding: 8px;">${escapeHtml(timestamp)}</td></tr>
        </table>
      </div>
    `
  };

  try {
    await getErrorEmailTransporter().sendMail(mailOptions);
  } catch (emailErr) {
    logger.error({ err: emailErr }, "Failed to send error email");
  }
}

// Normalise framework/library errors into { status, message } pairs so we
// don't leak internals or return 500s for client mistakes.
function normaliseError(err) {
  if (!err) return { status: 500, message: "Internal Server Error" };

  if (err.name === "ZodError") {
    return { status: 400, message: "Validation error", details: err.flatten?.() };
  }
  if (err.name === "CastError") {
    return { status: 400, message: "Invalid identifier" };
  }
  if (err.name === "ValidationError" && err.errors) {
    const message = Object.values(err.errors)[0]?.message || "Validation failed";
    return { status: 400, message };
  }
  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") return { status: 413, message: "File is too large" };
    if (err.code === "LIMIT_FILE_COUNT") return { status: 400, message: "Too many files" };
    if (err.code === "LIMIT_UNEXPECTED_FILE") return { status: 400, message: "Unexpected file field" };
    return { status: 400, message: "File upload error" };
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    return { status: 409, message: field ? `A record with that ${field} already exists` : "Duplicate record" };
  }
  if (err.type === "entity.parse.failed") {
    return { status: 400, message: "Invalid JSON body" };
  }
  if (err.type === "entity.too.large") {
    return { status: 413, message: "Request body too large" };
  }

  const status = err.status || err.statusCode || 500;
  return {
    status,
    message: status >= 500 ? "Internal Server Error" : (err.message || "Request failed")
  };
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const { status, message, details } = normaliseError(err);

  if (status >= 500) {
    logger.error({ err, url: req.url, method: req.method }, "Request error");
    if (process.env.NODE_ENV === "production") {
      sendErrorEmail(err, req).catch(() => {});
    }
  } else {
    logger.warn({ url: req.url, method: req.method, status, msg: err.message }, "Request rejected");
  }

  res.status(status).json({
    error: message,
    ...(details && { details }),
    ...(process.env.NODE_ENV === "development" && status >= 500 && { stack: err.stack })
  });
}

export { logger };
