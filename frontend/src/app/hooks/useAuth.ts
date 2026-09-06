"use client";

import { useState, useEffect, useCallback } from "react";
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

  // Initialize auth state via httpOnly cookie check on mount
  useEffect(() => {
    fetchMe();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await apiClient.post("/api/auth/login", { email, password });
      setUser(res.data.user);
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
  };

  const refreshUsage = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me");
      setUser(res.data);
    } catch {
      // Ignore background refresh errors
    }
  }, [user]);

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
