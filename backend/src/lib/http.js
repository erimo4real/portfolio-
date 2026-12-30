// Small helpers for consistent HTTP error handling across services.

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

export function notFound(message = "Not found") {
  return httpError(404, message);
}

export function badRequest(message = "Bad request") {
  return httpError(400, message);
}

// Throws a 404 when a document is null/undefined, otherwise returns it.
export function or404(doc, message = "Not found") {
  if (!doc) throw notFound(message);
  return doc;
}

// Safely parse JSON string values coming from multipart form fields.
// Returns `fallback` when the value is undefined; throws 400 on invalid JSON.
export function parseJsonField(value, fieldName, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    throw badRequest(`Invalid JSON in "${fieldName}"`);
  }
}
