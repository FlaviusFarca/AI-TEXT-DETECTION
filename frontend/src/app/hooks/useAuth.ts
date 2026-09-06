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
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Initialize auth state from storage
  useEffect(() => {
    const savedToken = localStorage.getItem("textscan_jwt_token");
    if (savedToken) {
      setToken(savedToken);
      fetchMe(savedToken);
    } else {
      setIsLoading(false);
    }
  }, []);

  const fetchMe = async (jwtToken: string) => {
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me", {
        headers: { Authorization: `Bearer ${jwtToken}` },
      });
      setUser(res.data);
    } catch {
      // Invalid or expired token
      localStorage.removeItem("textscan_jwt_token");
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await apiClient.post("/api/auth/login", { email, password });
      const { access_token, user: userData } = res.data;
      localStorage.setItem("textscan_jwt_token", access_token);
      setToken(access_token);
      setUser(userData);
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
      const { access_token, user: userData } = res.data;
      localStorage.setItem("textscan_jwt_token", access_token);
      setToken(access_token);
      setUser(userData);
      return true;
    } catch (err) {
      setAuthError(extractErrorMessage(err));
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem("textscan_jwt_token");
    setToken(null);
    setUser(null);
  };

  const refreshUsage = useCallback(async () => {
    if (!token) return;
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me");
      setUser(res.data);
    } catch {
      // Ignore background refresh errors
    }
  }, [token]);

  return {
    user,
    token,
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
