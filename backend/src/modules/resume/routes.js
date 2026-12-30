import express from "express";
import multer from "multer";
import { getPublicResume, adminCreateResume, adminListResumes, adminActivateResume, adminDeleteResume } from "./service.js";
import { requireAdmin } from "../../middleware/auth.js";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { v2 as cloudinary } from "cloudinary";
import { logger } from "../../middleware/error.js";

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Upload a PDF as a Cloudinary "raw" resource.
// Raw public IDs MUST include the file extension, otherwise Cloudinary serves
// the file with no extension and a generic `application/octet-stream` type
// (which makes the downloaded resume unusable on Windows/macOS).
const uploadPdfToCloudinary = (fileBuffer, publicId) => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        resource_type: "raw",
        public_id: publicId,
        overwrite: false
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    ).end(fileBuffer);
  });
};

const isPdfBuffer = (buffer) =>
  Buffer.isBuffer(buffer) && buffer.subarray(0, 5).toString("latin1") === "%PDF-";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") return cb(null, true);
    cb(Object.assign(new Error("Only PDF files allowed"), { status: 400 }));
  }
});

export const resumeRouter = express.Router();

resumeRouter.get("/", async (req, res, next) => {
  try {
    const r = await getPublicResume();
    res.json(r || {});
  } catch (err) {
    next(err);
  }
});

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional()
});
resumeRouter.get("/admin", requireAdmin, validate(paginationQuery, "query"), async (req, res, next) => {
  try {
    const list = await adminListResumes(req.query);
    res.json(list);
  } catch (err) {
    next(err);
  }
});

const resumeCreateBody = z.object({ version: z.string().trim().min(1).max(100) });
resumeRouter.post("/admin", requireAdmin, upload.single("file"), validate(resumeCreateBody), async (req, res, next) => {
  try {
    const { version } = req.body;
    if (!req.file) return res.status(400).json({ error: "PDF file required" });
    if (!isPdfBuffer(req.file.buffer)) {
      return res.status(400).json({ error: "Only PDF files allowed" });
    }

    let filePath;
    try {
      const versionSlug = (version || "resume")
        .trim()
        .replace(/[^\w\- ]+/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "") || "resume";
      // Include the .pdf extension in the raw public ID so the Cloudinary URL
      // ends in .pdf and is delivered with the correct filename/content type.
      const publicId = `portfolio/resumes/${versionSlug}-${Date.now()}.pdf`;
      const result = await uploadPdfToCloudinary(req.file.buffer, publicId);
      filePath = result.secure_url;
    } catch (uploadErr) {
      logger.error({ err: uploadErr }, "Cloudinary upload error");
      return next(uploadErr);
    }

    const created = await adminCreateResume({ version, path: filePath }, req.adminId);
    res.json(created);
  } catch (err) {
    next(err);
  }
});

resumeRouter.post("/admin/:id/activate", requireAdmin, async (req, res, next) => {
  try {
    const updated = await adminActivateResume(req.params.id, req.adminId);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

resumeRouter.delete("/admin/:id", requireAdmin, async (req, res, next) => {
  try {
    await adminDeleteResume(req.params.id, req.adminId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
