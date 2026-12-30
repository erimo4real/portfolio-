// API library module
// Configures axios instance with base URL and cookie support for authentication
import axios from "axios";

// Get API URL from environment variable (for production) or use proxy (for local dev)
// In production: https://portfolio-backend.onrender.com
// In dev: /api (proxied to localhost:4000)
export const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) {
    // Production: use full URL (remove /api suffix if present, with or without trailing slash)
    return envUrl.replace(/\/api\/?$/, "").replace(/\/$/, "");
  }
  // Development: use proxy
  return "";
};

// Create axios instance with default configuration
export const api = axios.create({
  baseURL: getApiUrl() + "/api",
  withCredentials: true,
  headers: { "X-Requested-With": "XMLHttpRequest" }
});

// Also ensure credentials are sent with every request and let browser set Content-Type for FormData
api.interceptors.request.use((config) => {
  config.withCredentials = true;
  return config;
});

// Extract a human-readable message from an axios/network error.
// The backend returns `{ error: "..." }`; validation errors also include `details`.
export function getApiError(err, fallback = "Something went wrong. Please try again.") {
  const data = err?.response?.data;
  if (data) {
    const fieldErrors = data.details?.fieldErrors;
    if (fieldErrors) {
      const first = Object.values(fieldErrors).flat().filter(Boolean)[0];
      if (first) return first;
    }
    const formErrors = data.details?.formErrors;
    if (Array.isArray(formErrors) && formErrors[0]) return formErrors[0];
    if (data.error) return data.error;
    if (data.message) return data.message;
  }
  if (err?.code === "ERR_NETWORK") return "Cannot reach the server. Please check your connection.";
  return err?.message || fallback;
}
