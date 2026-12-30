import jwt from "jsonwebtoken";
import { getAdminById } from "../modules/auth/repository.js";

function extractToken(req) {
  const cookieToken = req.cookies?.auth_token;
  if (cookieToken) return cookieToken;
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
}

export async function requireAdmin(req, res, next) {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (payload.role !== "admin" || !payload.sub) {
    return res.status(403).json({ error: "Forbidden" });
  }

  try {
    const admin = await getAdminById(payload.sub);
    if (!admin) return res.status(401).json({ error: "Unauthorized" });

    // Token version is bumped on password reset so old sessions stop working.
    if ((admin.tokenVersion || 0) !== (payload.tv || 0)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    req.adminId = payload.sub;
    next();
  } catch (err) {
    next(err);
  }
}

export { extractToken };
