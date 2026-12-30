import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./docs/swagger.js";
import cookieParser from "cookie-parser";
import passport from "passport";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import { csrfProtection } from "./middleware/csrf.js";
import { connectDb } from "./config/db.js";
import { authRouter } from "./modules/auth/routes.js";
import { profileRouter } from "./modules/profile/routes.js";
import { skillsRouter } from "./modules/skills/routes.js";
import { projectsRouter } from "./modules/projects/routes.js";
import { blogRouter } from "./modules/blog/routes.js";
import { resumeRouter } from "./modules/resume/routes.js";
import { contactRouter } from "./modules/contact/routes.js";
import { analyticsRouter } from "./modules/analytics/routes.js";
import { errorHandler, logger } from "./middleware/error.js";
import { requireAdmin } from "./middleware/auth.js";

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  logger.fatal({ reason }, "Unhandled rejection");
  process.exit(1);
});

const weakSecrets = new Set([
  "replace_this_with_a_secure_random_secret_key",
  "dev_secret_key_change_in_prod",
  "secret",
  "changeme"
]);

if (!process.env.JWT_SECRET) {
  logger.fatal("JWT_SECRET is not set in environment variables!");
  process.exit(1);
}

if (process.env.JWT_SECRET.length < 32 || weakSecrets.has(process.env.JWT_SECRET)) {
  logger.fatal("JWT_SECRET is too weak. Use a random value of at least 32 characters (e.g. `openssl rand -hex 32`).");
  process.exit(1);
}

if (!process.env.MONGO_URI) {
  logger.fatal("MONGO_URI is not set in environment variables!");
  process.exit(1);
}

const isProduction = process.env.NODE_ENV === "production";

if (isProduction && !process.env.FRONTEND_URL) {
  logger.warn("FRONTEND_URL is not set; CORS will only allow localhost origins. Set FRONTEND_URL to your deployed site.");
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", 1);

const normaliseOrigin = (o) => (o ? o.replace(/\/$/, "") : o);

const allowedOrigins = [
  normaliseOrigin(process.env.FRONTEND_URL),
  ...(isProduction ? [] : ["http://localhost:5173", "http://localhost:5174"])
].filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  const clean = normaliseOrigin(origin);
  return allowedOrigins.includes(clean);
};

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      // 403 (not 500) so it is treated as a client error, not an alert-worthy crash.
      callback(Object.assign(new Error("Not allowed by CORS"), { status: 403 }));
    }
  },
  credentials: true
}));
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https://res.cloudinary.com", "https://*.supabase.co"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
if (isProduction) {
  app.use((req, res, next) => {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    next();
  });
}
app.use(csrfProtection);
app.use(cookieParser(process.env.JWT_SECRET));
app.use(express.json({ limit: "50kb" }));
app.use(express.urlencoded({ extended: true, limit: "50kb" }));
app.use(mongoSanitize());
app.use(passport.initialize());
app.use(morgan(isProduction ? "combined" : "dev"));

const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300 });
app.use("/api/", apiLimiter);

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: { error: "Too many attempts, try again later" } });
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/forgot-password", authLimiter);
app.use("/api/auth/reset-password", authLimiter);

// Public contact submissions only — admin contact endpoints have their own limit.
const contactLimiter = rateLimit({ windowMs: 60 * 1000, max: 5, message: { error: "Too many requests, try again later" } });
app.post("/api/contact", contactLimiter);

const adminLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, message: { error: "Too many requests, try again later" } });
app.use("/api/contact/admin", adminLimiter);

const analyticsLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, message: { error: "Too many requests, try again later" } });
app.use("/api/analytics/track", analyticsLimiter);

const uploadDir = path.join(__dirname, "..", "storage", "uploads");
try {
  fs.mkdirSync(uploadDir, { recursive: true });
} catch {}
app.use("/uploads", express.static(uploadDir));

app.get("/api/health", (req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

app.use("/api/auth", authRouter);
app.use("/api/profile", profileRouter);
app.use("/api/skills", skillsRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/blog", blogRouter);
app.use("/api/resume", resumeRouter);
app.use("/api/contact", contactRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/docs", requireAdmin, swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// JSON 404 for unknown API routes (instead of Express' HTML default)
app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use(errorHandler);

const port = process.env.PORT || 4000;
connectDb()
  .then(() => {
    app.listen(port, () => {
      logger.info(`Backend server running on port ${port}`);
    });
  })
  .catch((err) => {
    logger.fatal({ err }, "Failed to connect to DB");
    process.exit(1);
  });
