// Shape returned by GET /api/skills — skills grouped by category.
export type SkillItem = {
  id: string;
  name: string;
};

export type SkillCategory = "Frontend" | "Backend" | "DevOps" | "Tooling" | "Mobile";

export type SkillsByCategory = Partial<Record<SkillCategory, SkillItem[]>>;
