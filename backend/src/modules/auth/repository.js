import { Admin } from "./model.js";

export function normaliseIdentifier(identifier) {
  const value = String(identifier || "").trim();
  return value.includes("@") ? value.toLowerCase() : value;
}

export async function findAdminByEmailOrPhone(identifier) {
  const value = String(identifier || "").trim();
  const query = { $or: [{ email: value.toLowerCase() }, { phone: value }] };
  return Admin.findOne(query).exec();
}

export async function findAdminByGoogleId(googleId) {
  return Admin.findOne({ googleId }).exec();
}

export async function findAdminByEmail(email) {
  return Admin.findOne({ email: String(email || "").trim().toLowerCase() }).exec();
}

export async function createAdmin({ email, phone, passwordHash, googleId, name, avatar }) {
  const doc = new Admin({
    email: email ? email.toLowerCase() : undefined,
    phone,
    passwordHash,
    googleId,
    name,
    avatar
  });
  return doc.save();
}

export async function updateAdminGoogleId(adminId, googleId, avatar) {
  return Admin.findByIdAndUpdate(adminId, { googleId, avatar }, { returnDocument: "after" }).exec();
}

export async function updateAdminPassword(adminId, passwordHash) {
  // Also clears any pending reset token and bumps tokenVersion so tokens
  // issued before the reset are rejected immediately.
  return Admin.findByIdAndUpdate(
    adminId,
    {
      passwordHash,
      $inc: { tokenVersion: 1 },
      $unset: { resetTokenHash: "", resetTokenExpiry: "" }
    },
    { returnDocument: "after" }
  ).exec();
}

export async function getAdminById(adminId) {
  return Admin.findById(adminId).select('-passwordHash').exec();
}

export async function findAdminByResetTokenHash(hash) {
  return Admin.findOne({ resetTokenHash: hash, resetTokenExpiry: { $gt: new Date() } }).exec();
}

export async function updateAdminResetToken(adminId, resetTokenHash, resetTokenExpiry) {
  return Admin.findByIdAndUpdate(adminId, { resetTokenHash, resetTokenExpiry }, { returnDocument: "after" }).exec();
}

export async function clearAdminResetToken(adminId) {
  return Admin.findByIdAndUpdate(adminId, { $unset: { resetTokenHash: "", resetTokenExpiry: "" } }, { returnDocument: "after" }).exec();
}
