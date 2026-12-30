// Backwards-compatible thin wrapper around the single shared axios instance.
// Uses the same base URL / cookie / CSRF configuration as the rest of the app.
import { api as sharedApi } from "../../lib/api.js";

export const apiClient = sharedApi;
export const api = sharedApi;

export async function get(path, params) {
  const res = await apiClient.get(path, { params });
  return res.data;
}

export async function post(path, data) {
  const res = await apiClient.post(path, data);
  return res.data;
}
