import type { SkillsByCategory } from "../../../types/skill";

export interface SkillRepository {
  list(): Promise<SkillsByCategory>;
}
