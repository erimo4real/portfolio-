import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { connectDb } from "../config/db.js";
import { Admin } from "../modules/auth/model.js";
import { Profile } from "../modules/profile/model.js";
import { Skill } from "../modules/skills/model.js";
import { Project } from "../modules/projects/model.js";
import { Blog } from "../modules/blog/model.js";
import { Resume } from "../modules/resume/model.js";
import { ContactMessage } from "../modules/contact/model.js";
import { AnalyticsEvent } from "../modules/analytics/model.js";
import { AuditLog } from "../modules/audit/model.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// backend/storage — the folder the server actually serves uploads from
const storageDir = path.join(__dirname, "..", "..", "storage");

async function dumpCollection(model, outFile, projection = undefined) {
  const query = model.find({}, projection);
  const docs = await query.lean().exec();
  await fs.promises.writeFile(outFile, JSON.stringify(docs, null, 2), "utf8");
}

async function run() {
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const baseDir = path.join(storageDir, "backups", ts);
  await fs.promises.mkdir(baseDir, { recursive: true });

  await connectDb();

  // Never export password hashes or reset tokens
  await dumpCollection(Admin, path.join(baseDir, "admins.json"), { passwordHash: 0, resetTokenHash: 0, resetTokenExpiry: 0 });
  await dumpCollection(Profile, path.join(baseDir, "profiles.json"));
  await dumpCollection(Skill, path.join(baseDir, "skills.json"));
  await dumpCollection(Project, path.join(baseDir, "projects.json"));
  await dumpCollection(Blog, path.join(baseDir, "blogs.json"));
  await dumpCollection(Resume, path.join(baseDir, "resumes.json"));
  await dumpCollection(ContactMessage, path.join(baseDir, "contacts.json"));
  await dumpCollection(AnalyticsEvent, path.join(baseDir, "analytics.json"));
  await dumpCollection(AuditLog, path.join(baseDir, "audit.json"));

  const uploadsSrc = path.join(storageDir, "uploads");
  const uploadsDest = path.join(baseDir, "uploads");
  try {
    await fs.promises.cp(uploadsSrc, uploadsDest, { recursive: true });
  } catch (err) {
    console.warn("Uploads copy skipped:", err.message);
  }

  console.log("Backup completed at", baseDir);
  process.exit(0);
}

run().catch((err) => {
  console.error("Backup failed:", err);
  process.exit(1);
});
