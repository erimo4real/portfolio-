import { get } from "../../../shared/http/apiClient.js";
import type { SkillsByCategory } from "../../../types/skill";
import type { SkillRepository } from "../domain/skillRepository";

export default class SkillRepositoryHttp implements SkillRepository {
  // GET /skills returns skills already grouped by category
  // (e.g. { Frontend: [{ id, name }], Backend: [...] })
  async list(): Promise<SkillsByCategory> {
    return await get("/skills");
  }
}
