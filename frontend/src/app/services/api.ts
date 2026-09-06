import axios, { AxiosInstance, AxiosError } from "axios";
import { DEFAULT_API_TIMEOUT } from "../constants/config";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: DEFAULT_API_TIMEOUT,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Automatically sends httpOnly cookies; attaches X-CSRF-Token and developer X-API-Key
apiClient.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const apiKey = localStorage.getItem("textscan_active_api_key");
    if (apiKey) {
      config.headers["X-API-Key"] = apiKey;
    }
    // Attach CSRF token from cookie if available for state-changing requests
    const match = document.cookie.match(new RegExp("(^| )csrf_token=([^;]+)"));
    if (match && match[2]) {
      config.headers["X-CSRF-Token"] = decodeURIComponent(match[2]);
    }
  }
  return config;
});

// Helper for extracting clean error messages from API or Network failures
export function extractErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{ detail?: string }>;
    if (axiosErr.response?.data?.detail) {
      return axiosErr.response.data.detail;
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
      return "Authentication required. Please sign in or check your API key.";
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
