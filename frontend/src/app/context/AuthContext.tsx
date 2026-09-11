"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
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

export interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  setAuthError: (err: string | null) => void;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, full_name: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUsage: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const fetchMe = useCallback(async () => {
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me");
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await apiClient.post("/api/auth/login", { email, password });
      if (!res.data || !res.data.user) {
        setAuthError("Authentication failed: Invalid server response.");
        return false;
      }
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
      if (!res.data || !res.data.user) {
        setAuthError("Registration failed: Invalid server response.");
        return false;
      }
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
      // Ignore network errors
    }
    setUser(null);
  };

  const refreshUsage = useCallback(async () => {
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me");
      setUser(res.data);
    } catch {
      // Ignore background refresh errors
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        authError,
        setAuthError,
        login,
        register,
        logout,
        refreshUsage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
