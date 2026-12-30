import { createOrUpdateProfile, getPublishedProfile, listProfiles, updateProfile, getProfileById, getProfileByAdminId, publishExclusively } from "./repository.js";
import { recordAudit } from "../audit/service.js";
import { logger } from "../../middleware/error.js";
import { or404 } from "../../lib/http.js";

function withId(doc) {
  return doc ? { ...doc.toObject(), id: doc._id.toString() } : null;
}

export async function getPublicProfile() {
  const p = await getPublishedProfile();
  if (!p) return null;
  
  return {
    name: p.name,
    headline: p.headline,
    bioMarkdown: p.bioMarkdown,
    imagePath: p.imagePath
  };
}

export async function getMainProfileForAdmin(adminId) {
  try {
    let profile = await getProfileByAdminId(adminId);
    
    if (!profile) {
      return {
        id: null,
        adminId: adminId,
        name: '',
        headline: '',
        bioMarkdown: '',
        status: 'draft',
        imagePath: null
      };
    }
    
    return withId(profile);
  } catch (error) {
    logger.error({ err: error }, 'Error in getMainProfileForAdmin');
    return {
      id: null,
      adminId: adminId,
      name: '',
      headline: '',
      bioMarkdown: '',
      status: 'draft',
      imagePath: null
    };
  }
}

export async function adminCreateProfile(data, adminId) {
  try {
    const profile = await createOrUpdateProfile(adminId, data);
    await recordAudit(adminId, "create", "profile", profile.id, { headline: data.headline || "Profile Updated" });
    return withId(profile);
  } catch (error) {
    logger.error({ err: error }, 'Error in adminCreateProfile');
    throw error;
  }
}

export async function adminUpdateProfile(id, data, adminId) {
  try {
    // Strip undefined values so omitted fields are not cleared
    const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
    const profile = or404(await updateProfile(id, clean), "Profile not found");
    await recordAudit(adminId, "update", "profile", id, { headline: data.headline || profile?.headline || "Profile Updated" });
    return withId(profile);
  } catch (error) {
    logger.error({ err: error }, 'Error in adminUpdateProfile');
    throw error;
  }
}

export async function adminListProfiles(opts) {
  const result = await listProfiles(opts);
  return {
    ...result,
    docs: result.docs.map(withId)
  };
}

export async function adminPublishProfile(id, adminId) {
  const p = or404(await getProfileById(id), "Profile not found");
  // Only one profile can be published at a time
  await publishExclusively(id);
  const updated = or404(await updateProfile(id, { status: "published" }), "Profile not found");
  await recordAudit(adminId, "publish", "profile", id, {});
  return withId(updated);
}

export async function adminUnpublishProfile(id, adminId) {
  or404(await getProfileById(id), "Profile not found");
  const updated = or404(await updateProfile(id, { status: "draft" }), "Profile not found");
  await recordAudit(adminId, "unpublish", "profile", id, {});
  return withId(updated);
}
