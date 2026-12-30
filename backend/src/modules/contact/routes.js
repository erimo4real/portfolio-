import express from "express";
import { submitContact, adminListContacts, adminUpdateContact, adminDeleteContact, adminGetUnread } from "./service.js";
import { requireAdmin } from "../../middleware/auth.js";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";

export const contactRouter = express.Router();

const contactBody = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  message: z.string().min(1).max(5000)
});
/**
 * POST /contact
 * @openapi
 * /contact:
 *   post:
 *     tags: [Contact]
 *     summary: Submit a contact message
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, message]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               message: { type: string, maxLength: 5000 }
 *     responses:
 *       200:
 *         description: Message sent
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id: { type: string }
 */
contactRouter.post("/", validate(contactBody), async (req, res, next) => {
  try {
    const { name, email, message } = req.body;
    const created = await submitContact({ name, email, message });
    res.json({ id: created.id });
  } catch (err) {
    next(err);
  }
});

const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  read: z.enum(["true", "false"]).optional()
});
contactRouter.get("/admin/unread", requireAdmin, async (req, res, next) => {
  try {
    const list = await adminGetUnread();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

contactRouter.get("/admin", requireAdmin, validate(paginationQuery, "query"), async (req, res, next) => {
  try {
    const list = await adminListContacts(req.query);
    res.json(list);
  } catch (err) {
    next(err);
  }
});

const updateParams = z.object({ id: z.string().min(1) });
const updateBody = z.object({
  read: z.boolean().optional()
});
contactRouter.put("/admin/:id", requireAdmin, validate(updateParams, "params"), validate(updateBody), async (req, res, next) => {
  try {
    const updated = await adminUpdateContact(req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

contactRouter.delete("/admin/:id", requireAdmin, validate(updateParams, "params"), async (req, res, next) => {
  try {
    await adminDeleteContact(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
