import SkillRepositoryHttp from "../infra/SkillRepositoryHttp";
import type { SkillsByCategory } from "../../../types/skill";

export async function getSkills(): Promise<SkillsByCategory> {
  const repo = new SkillRepositoryHttp();
  return await repo.list();
}
