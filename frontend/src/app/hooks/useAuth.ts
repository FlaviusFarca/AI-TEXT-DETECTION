"use client";

import { useState, useEffect, useCallback, useContext } from "react";
import { apiClient, extractErrorMessage } from "../services/api";
import { AuthContext, AuthContextType, UserProfile } from "../context/AuthContext";

export type { UserProfile, AuthContextType };

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context) {
    return context;
  }
  return useLocalAuth();
}

function useLocalAuth(): AuthContextType {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const broadcastAuthChange = (newUser: UserProfile | null) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("textscan-auth-change", { detail: { user: newUser } }));
    }
  };

  // Initialize auth state via httpOnly cookie check on mount & listen for cross-component auth events
  useEffect(() => {
    let isMounted = true;

    const fetchMe = async () => {
      try {
        const res = await apiClient.get<UserProfile>("/api/auth/me");
        if (isMounted) setUser(res.data);
      } catch {
        if (isMounted) setUser(null);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchMe();

    if (typeof window === "undefined") return;

    const handleAuthChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ user?: UserProfile | null }>;
      if (customEvent.detail && "user" in customEvent.detail) {
        if (isMounted) setUser(customEvent.detail.user ?? null);
      } else {
        fetchMe();
      }
    };

    window.addEventListener("textscan-auth-change", handleAuthChange);
    return () => {
      isMounted = false;
      window.removeEventListener("textscan-auth-change", handleAuthChange);
    };
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await apiClient.post("/api/auth/login", { email, password });
      setUser(res.data.user);
      broadcastAuthChange(res.data.user);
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
      broadcastAuthChange(res.data.user);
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
    broadcastAuthChange(null);
  };

  const refreshUsage = useCallback(async () => {
    try {
      const res = await apiClient.get<UserProfile>("/api/auth/me");
      setUser(res.data);
      broadcastAuthChange(res.data);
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
