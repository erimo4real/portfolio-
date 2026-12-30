import { createResume, deactivateOthers, getActiveResume, getResumeById, listResumes, updateResume, deleteResume } from "./repository.js";
import { recordAudit } from "../audit/service.js";
import { or404 } from "../../lib/http.js";

export async function getPublicResume() {
  const r = await getActiveResume();
  if (!r) return null;
  return { version: r.version, path: r.path };
}

export async function adminListResumes(opts) {
  const result = await listResumes(opts);
  return {
    ...result,
    docs: result.docs.map(r => ({
      ...r.toObject(),
      id: r._id.toString()
    }))
  };
}

export async function adminCreateResume(data, adminId) {
  const resume = await createResume(data);
  await recordAudit(adminId, "create", "resume", resume.id, { version: resume.version });
  return { ...resume.toObject(), id: resume._id.toString() };
}

export async function adminActivateResume(id, adminId) {
  // Validate the target BEFORE deactivating the current resume, so a bad id
  // can never leave the site with no active resume.
  or404(await getResumeById(id), "Resume not found");
  await deactivateOthers(id);
  const updated = or404(await updateResume(id, { active: true }), "Resume not found");
  await recordAudit(adminId, "activate", "resume", id, {});
  return { ...updated.toObject(), id: updated._id.toString() };
}

export async function adminDeleteResume(id, adminId) {
  const removed = await deleteResume(id);
  or404(removed, "Resume not found");
  await recordAudit(adminId, "delete", "resume", id, {});
}
