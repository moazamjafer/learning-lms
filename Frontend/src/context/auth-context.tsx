"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import type { AuthUser, TeacherStatus } from "@/lib/types";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  teacherStatus: TeacherStatus;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: "student" | "teacher";
    bio?: string;
  }) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeUser(raw: AuthUser): AuthUser {
  return {
    ...raw,
    id: raw.id || raw._id || "",
    teacherStatus: raw.teacherProfile?.status ?? raw.teacherStatus ?? "none",
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: AuthUser }>("/auth/me");
      setUser(normalizeUser(data.user));
    } catch (err) {
      // Only a rejected token should log the user out; a network/5xx blip should not.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setStoredToken(null);
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.token);
    const normalized = normalizeUser(data.user);
    setUser(normalized);
    return normalized;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    role: "student" | "teacher";
    bio?: string;
  }) => {
    const data = await apiFetch<{ token: string; user: AuthUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    const normalized = normalizeUser(data.user);
    setUser(normalized);
    return normalized;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  const teacherStatus = user?.teacherStatus ?? "none";

  return (
    <AuthContext.Provider
      value={{ user, loading, teacherStatus, login, register, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
