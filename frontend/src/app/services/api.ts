import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from "axios";
import { DEFAULT_API_TIMEOUT } from "../constants/config";

const isServer = typeof window === "undefined";
const API_BASE_URL = isServer && process.env.INTERNAL_BACKEND_URL
  ? process.env.INTERNAL_BACKEND_URL
  : (process.env.NEXT_PUBLIC_API_URL || "");

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_API_TIMEOUT,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// In-Memory Ephemeral API Key (Zero Storage, Immune to LocalStorage XSS Persistence)
let sessionEphemeralApiKey: string | null = null;

export function setSessionEphemeralApiKey(key: string | null): void {
  sessionEphemeralApiKey = key ? key.trim() : null;
}

export function getSessionEphemeralApiKey(): string | null {
  return sessionEphemeralApiKey;
}

export function getCsrfTokenFromCookie(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp("(^| )csrf_token=([^;]+)"));
  return match && match[2] ? decodeURIComponent(match[2]) : null;
}

export async function refreshCsrfToken(): Promise<string | null> {
  try {
    const url = API_BASE_URL ? `${API_BASE_URL}/api/auth/csrf-token` : "/api/auth/csrf-token";
    await axios.get(url, { withCredentials: true });
    return getCsrfTokenFromCookie();
  } catch {
    return null;
  }
}

// Proactively request a CSRF token on initial browser load if not already set
if (typeof window !== "undefined" && !getCsrfTokenFromCookie()) {
  refreshCsrfToken().catch(() => {});
}

// Request Interceptor: Automatically sends httpOnly cookies, attaches double-submit X-CSRF-Token, and injects ephemeral API key if active
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (sessionEphemeralApiKey) {
    config.headers["X-API-Key"] = sessionEphemeralApiKey;
  }

  const method = config.method?.toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method || "")) {
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      config.headers["X-CSRF-Token"] = csrfToken;
    }
  }
  return config;
});

// Response Interceptor: Automatically refreshes CSRF token and retries request on 403 CSRF validation failures
let csrfRefreshPromise: Promise<string | null> | null = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 403 &&
      typeof error.response?.data?.detail === "string" &&
      error.response.data.detail.toLowerCase().includes("csrf") &&
      originalRequest &&
      !originalRequest._csrfRetry
    ) {
      originalRequest._csrfRetry = true;
      if (!csrfRefreshPromise) {
        csrfRefreshPromise = refreshCsrfToken().finally(() => {
          csrfRefreshPromise = null;
        });
      }
      const newToken = await csrfRefreshPromise;
      if (newToken) {
        originalRequest.headers["X-CSRF-Token"] = newToken;
        return apiClient(originalRequest);
      }
    }
    return Promise.reject(error);
  }
);

// Helper for extracting clean error messages from API or Network failures
export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{ detail?: unknown }>;
    if (axiosErr.response?.data?.detail) {
      const detail = axiosErr.response.data.detail;
      if (typeof detail === "string") {
        return detail;
      }
      if (Array.isArray(detail)) {
        return detail
          .map((item: unknown) => {
            if (typeof item === "string") return item;
            if (item && typeof item === "object") {
              const record = item as Record<string, unknown>;
              const loc = record.loc;
              const field = Array.isArray(loc) ? loc[loc.length - 1] : loc || "";
              const msg = record.msg || JSON.stringify(record);
              return field ? `${String(field)}: ${String(msg)}` : String(msg);
            }
            return String(item);
          })
          .join("; ");
      }
      if (typeof detail === "object") {
        return JSON.stringify(detail);
      }
      return String(detail);
    }
    if (axiosErr.code === "ECONNABORTED" || axiosErr.message.includes("timeout")) {
      return "Network timeout: The model inference took too long. Please try a shorter fragment or verify backend status.";
    }
    if (axiosErr.response?.status === 429) {
      return "Rate limit exceeded (120 req/min). Please pause briefly before submitting additional texts.";
    }
    if (axiosErr.response?.status === 413) {
      return "Payload too large. Maximum supported text is 150,000 characters.";
    }
    if (axiosErr.response?.status === 401) {
      return "Authentication required. Please sign in or check your credentials.";
    }
    if (axiosErr.message === "Network Error") {
      return "Unable to connect to TextScan API at " + API_BASE_URL + ". Ensure backend is running.";
    }
    return axiosErr.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return "An unexpected system error occurred during evaluation.";
}

export default apiClient;
