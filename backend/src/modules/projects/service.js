import slugify from "slugify";
import { createProject, deleteProject, getProjectBySlug, listAllProjects, listPublicProjects, updateProject, setProjectPublished, setProjectFeatured, reorderProjects } from "./repository.js";
import { logger } from "../../middleware/error.js";
import { or404 } from "../../lib/http.js";

function makeSlug(title) {
  return slugify(title || "", { lower: true, strict: true }) || `project-${Date.now().toString(36)}`;
}

function withId(doc) {
  return doc ? { ...doc.toObject(), id: doc._id.toString() } : null;
}

export async function listPublic() {
  const items = await listPublicProjects();
  return items.map(p => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    status: p.status,
    techStack: p.techStack,
    featured: p.featured,
    images: p.images,
    githubUrl: p.githubUrl,
    demoUrl: p.demoUrl,
    published: p.published,
    descriptionMarkdown: p.descriptionMarkdown,
    understanding: p.understanding,
    contribution: p.contribution
  }));
}

export async function getPublicBySlug(slug) {
  const p = await getProjectBySlug(slug);
  if (!p) return null;
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    descriptionMarkdown: p.descriptionMarkdown,
    techStack: p.techStack,
    status: p.status,
    featured: p.featured,
    images: p.images,
    githubUrl: p.githubUrl,
    demoUrl: p.demoUrl,
    understanding: p.understanding,
    contribution: p.contribution
  };
}

export async function adminList(opts) {
  const result = await listAllProjects(opts);
  return {
    ...result,
    docs: result.docs.map(p => ({
      ...p.toObject(),
      id: p._id.toString()
    }))
  };
}

export async function adminCreate(data) {
  try {
    const slug = data.slug || makeSlug(data.title);
    const project = await createProject({ ...data, slug });
    return withId(project);
  } catch (err) {
    logger.error({ err }, "Error in adminCreate");
    throw err;
  }
}

export async function adminUpdate(id, data) {
  // Strip undefined keys so Mongoose doesn't unset fields that weren't sent
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  if (clean.title && !clean.slug) clean.slug = makeSlug(clean.title);
  const project = or404(await updateProject(id, clean), "Project not found");
  return withId(project);
}

export async function adminDelete(id) {
  const removed = await deleteProject(id);
  or404(removed, "Project not found");
}

export async function adminPublish(id) {
  return withId(or404(await setProjectPublished(id, true), "Project not found"));
}

export async function adminUnpublish(id) {
  return withId(or404(await setProjectPublished(id, false), "Project not found"));
}

export async function adminFeature(id) {
  return withId(or404(await setProjectFeatured(id, true), "Project not found"));
}

export async function adminUnfeature(id) {
  return withId(or404(await setProjectFeatured(id, false), "Project not found"));
}

export function adminReorder(idOrder) {
  return reorderProjects(idOrder);
}
