import express from "express";
import multer from "multer";
import { listPublic, getPublicBySlug, adminCreate, adminDelete, adminList, adminUpdate, adminPublish, adminUnpublish, adminFeature, adminUnfeature, adminReorder } from "./service.js";
import { requireAdmin } from "../../middleware/auth.js";
import { recordAudit } from "../audit/service.js";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { v2 as cloudinary } from "cloudinary";
import { parseJsonField, badRequest } from "../../lib/http.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

let uploadCounter = 0;
const uploadToCloudinary = (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const publicId = `portfolio_site_${Date.now()}_${uploadCounter++}`;
    cloudinary.uploader.upload_stream(
      { folder: "portfolio/projects", public_id: publicId },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    ).end(fileBuffer);
  });
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const ok = ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype);
    if (ok) return cb(null, true);
    cb(Object.assign(new Error("Only JPEG, PNG or WebP images are allowed"), { status: 400 }));
  }
});

// URL fields accept a valid http(s)/any URL or an empty string (field cleared).
const optionalUrl = z.union([z.literal(""), z.string().url()]).optional().transform((v) => (v === "" ? undefined : v));

export const projectsRouter = express.Router();

projectsRouter.get("/", async (req, res, next) => {
  try {
    const list = await listPublic();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

projectsRouter.get("/:slug", async (req, res, next) => {
  try {
    const p = await getPublicBySlug(req.params.slug);
    if (!p) return res.status(404).json({ error: "Not found" });
    res.json(p);
  } catch (err) {
    next(err);
  }
});

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional()
});

projectsRouter.get("/admin/all", requireAdmin, validate(paginationQuery, "query"), async (req, res, next) => {
  try {
    const list = await adminList(req.query);
    res.json(list);
  } catch (err) {
    next(err);
  }
});

const projectCreateBody = z.object({
  title: z.string().min(1),
  descriptionMarkdown: z.string().optional(),
  techStack: z.string().optional(),
  status: z.enum(["idea", "in_progress", "completed"]).optional(),
  githubUrl: optionalUrl,
  demoUrl: optionalUrl,
  featured: z.union([z.string(), z.boolean()]).optional(),
  published: z.union([z.string(), z.boolean()]).optional(),
  understanding: z.string().optional(),
  contribution: z.string().optional()
});

const toBool = (value) => value === true || value === "true";

projectsRouter.post("/admin", requireAdmin, upload.array("images"), validate(projectCreateBody), async (req, res, next) => {
  try {
    const { title, descriptionMarkdown, techStack, status, githubUrl, demoUrl, featured, published, understanding, contribution } = req.body;
    const images = [];
    if (req.files && req.files.length > 0) {
      for (let i = 0; i < req.files.length; i++) {
        const result = await uploadToCloudinary(req.files[i].buffer);
        images.push({ path: result.secure_url, order: i });
      }
    }

    const parsedTechStack = parseJsonField(techStack, "techStack", []);
    if (!Array.isArray(parsedTechStack)) throw badRequest('"techStack" must be a JSON array of strings');

    const created = await adminCreate({
      title,
      descriptionMarkdown,
      techStack: parsedTechStack,
      status,
      githubUrl,
      demoUrl,
      featured: toBool(featured),
      // Leave undefined when omitted so the schema default (true) applies
      published: published === undefined ? undefined : toBool(published),
      understanding,
      contribution,
      images: images.length > 0 ? images : []
    });
    await recordAudit(req.adminId, "create", "project", created.id, { title });
    res.json(created);
  } catch (err) {
    next(err);
  }
});

const projectUpdateParams = z.object({ id: z.string().min(1) });
const projectUpdateBody = z.object({
  title: z.string().min(1).optional(),
  descriptionMarkdown: z.string().optional(),
  techStack: z.string().optional(),
  status: z.enum(["idea", "in_progress", "completed"]).optional(),
  githubUrl: optionalUrl,
  demoUrl: optionalUrl,
  featured: z.union([z.string(), z.boolean()]).optional(),
  published: z.union([z.string(), z.boolean()]).optional(),
  understanding: z.string().optional(),
  contribution: z.string().optional(),
  // JSON array of image objects to keep (or [] to remove all)
  existingImages: z.string().optional()
});

projectsRouter.put("/admin/:id", requireAdmin, upload.array("images"), validate(projectUpdateParams, "params"), validate(projectUpdateBody), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, descriptionMarkdown, techStack, status, githubUrl, demoUrl, featured, published, understanding, contribution, existingImages } = req.body;

    const parsedTechStack = techStack !== undefined
      ? parseJsonField(techStack, "techStack", [])
      : undefined;
    if (parsedTechStack !== undefined && !Array.isArray(parsedTechStack)) {
      throw badRequest('"techStack" must be a JSON array of strings');
    }

    // `existingImages` is only present when the client wants to set the image list.
    // When omitted entirely, the current images are left untouched.
    const imagesProvided = existingImages !== undefined || (req.files && req.files.length > 0);
    let existingImagesArray = parseJsonField(existingImages, "existingImages", []);
    if (!Array.isArray(existingImagesArray)) throw badRequest('"existingImages" must be a JSON array');
    existingImagesArray = existingImagesArray
      .filter((img) => img && typeof img.path === "string")
      .map((img, i) => ({ path: img.path, order: i }));

    // Get new uploaded images
    const newImages = [];
    if (req.files && req.files.length > 0) {
      for (let i = 0; i < req.files.length; i++) {
        const result = await uploadToCloudinary(req.files[i].buffer);
        newImages.push({ path: result.secure_url, order: existingImagesArray.length + i });
      }
    }

    const updateData = {
      title,
      descriptionMarkdown,
      techStack: parsedTechStack,
      status,
      githubUrl,
      demoUrl,
      featured: typeof featured !== "undefined" ? toBool(featured) : undefined,
      published: typeof published !== "undefined" ? toBool(published) : undefined,
      understanding,
      contribution
    };

    if (imagesProvided) {
      updateData.images = [...existingImagesArray, ...newImages];
    }

    const updated = await adminUpdate(id, updateData);
    await recordAudit(req.adminId, "update", "project", id, { title });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

projectsRouter.delete("/admin/:id", requireAdmin, async (req, res, next) => {
  try {
    await adminDelete(req.params.id);
    await recordAudit(req.adminId, "delete", "project", req.params.id, {});
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

projectsRouter.post("/admin/:id/publish", requireAdmin, async (req, res, next) => {
  try {
    const updated = await adminPublish(req.params.id);
    await recordAudit(req.adminId, "publish", "project", req.params.id, {});
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

projectsRouter.post("/admin/:id/unpublish", requireAdmin, async (req, res, next) => {
  try {
    const updated = await adminUnpublish(req.params.id);
    await recordAudit(req.adminId, "unpublish", "project", req.params.id, {});
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

projectsRouter.post("/admin/:id/feature", requireAdmin, async (req, res, next) => {
  try {
    const updated = await adminFeature(req.params.id);
    await recordAudit(req.adminId, "feature", "project", req.params.id, {});
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

projectsRouter.post("/admin/:id/unfeature", requireAdmin, async (req, res, next) => {
  try {
    const updated = await adminUnfeature(req.params.id);
    await recordAudit(req.adminId, "unfeature", "project", req.params.id, {});
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

const reorderBody = z.object({ idOrder: z.array(z.string().min(1)) });
projectsRouter.post("/admin/reorder", requireAdmin, validate(reorderBody), async (req, res, next) => {
  try {
    const { idOrder } = req.body;
    await adminReorder(idOrder);
    await recordAudit(req.adminId, "reorder", "project", "", { idOrder });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
