import { createSkill, deleteSkill, listAllSkills, listPublicSkills, updateSkill, reorderSkills } from "./repository.js";
import { recordAudit } from "../audit/service.js";
import { or404 } from "../../lib/http.js";

function withId(doc) {
  return doc ? { ...doc.toObject(), id: doc._id.toString() } : null;
}

export async function getPublicSkillsGrouped() {
  const items = await listPublicSkills();
  const grouped = { Frontend: [], Backend: [], DevOps: [], Tooling: [], Mobile: [] };
  for (const s of items) {
    if (grouped[s.category]) {
      grouped[s.category].push({ id: s.id, name: s.name });
    }
  }
  return grouped;
}

export async function adminListSkills(opts) {
  const result = await listAllSkills(opts);
  return {
    ...result,
    docs: result.docs.map(skill => ({
      ...skill.toObject(),
      id: skill._id.toString()
    }))
  };
}

export async function adminCreateSkill(data, adminId) {
  const skill = await createSkill(data);
  await recordAudit(adminId, "create", "skill", skill.id, { name: skill.name });
  return withId(skill);
}

export async function adminUpdateSkill(id, data, adminId) {
  const skill = or404(await updateSkill(id, data), "Skill not found");
  await recordAudit(adminId, "update", "skill", id, { name: data.name });
  return withId(skill);
}

export async function adminDeleteSkill(id, adminId) {
  const removed = await deleteSkill(id);
  or404(removed, "Skill not found");
  await recordAudit(adminId, "delete", "skill", id, {});
}

export async function adminReorderSkills(category, idOrder, adminId) {
  await reorderSkills(category, idOrder);
  await recordAudit(adminId, "reorder", "skill", "", { category, idOrder });
}
