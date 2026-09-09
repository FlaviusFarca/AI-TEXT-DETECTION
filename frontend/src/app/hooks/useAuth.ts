"use client";

import { useState, useEffect, useCallback, useId } from "react";
import { apiClient, extractErrorMessage } from "../services/api";

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  plan: string;
  words_used: number;
  words_limit: number;
  role?: string;
}

export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const instanceId = useId();

  const fetchMe = async () => {
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me");
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const broadcastAuthChange = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("textscan-auth-change", { detail: { sender: instanceId } }));
    }
  };

  // Initialize auth state via httpOnly cookie check on mount & listen for cross-component auth events
  useEffect(() => {
    fetchMe();
    if (typeof window === "undefined") return;
    const handleAuthChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ sender?: string }>;
      if (customEvent.detail?.sender === instanceId) {
        return;
      }
      fetchMe();
    };
    window.addEventListener("textscan-auth-change", handleAuthChange);
    return () => {
      window.removeEventListener("textscan-auth-change", handleAuthChange);
    };
  }, [instanceId]);

  const login = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await apiClient.post("/api/auth/login", { email, password });
      setUser(res.data.user);
      broadcastAuthChange();
      return true;
    } catch (err) {
      setAuthError(extractErrorMessage(err));
      return false;
    }
  };

  const register = async (email: string, password: string, full_name: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await apiClient.post("/api/auth/register", { email, password, full_name });
      setUser(res.data.user);
      broadcastAuthChange();
      return true;
    } catch (err) {
      setAuthError(extractErrorMessage(err));
      return false;
    }
  };

  const logout = async () => {
    try {
      await apiClient.post("/api/auth/logout");
    } catch {
      // Ignore network errors during logout
    }
    setUser(null);
    broadcastAuthChange();
  };

  const refreshUsage = useCallback(async () => {
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me");
      setUser(res.data);
    } catch {
      // Ignore background refresh errors
    }
  }, []);

  return {
    user,
    isAuthenticated: !!user,
    isLoading,
    authError,
    setAuthError,
    login,
    register,
    logout,
    refreshUsage,
  };
}
