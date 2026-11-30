import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";

export type Role = "learner" | "admin" | "reviewer" | "facilitator" | "impact" | "partner";
export interface Me {
  user: { id: string; name: string; email: string; role: Role } | null;
  profile?: { onboarded_at: string | null; recommended_track: string | null; daily_minutes: number | null } | null;
  consents?: Record<string, boolean>;
  ai: boolean;
  openAccess?: boolean;
}

const Ctx = createContext<{ me: Me | null; refresh: () => Promise<void>; logout: () => Promise<void> }>({ me: null, refresh: async () => {}, logout: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const refresh = useCallback(async () => {
    try {
      setMe(await api.get<Me>("/api/me"));
    } catch {
      setMe({ user: null, ai: false });
    }
  }, []);
  const logout = useCallback(async () => {
    await api.post("/api/auth/logout");
    await refresh();
  }, [refresh]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return <Ctx.Provider value={{ me, refresh, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
export const isStaff = (r?: Role) => !!r && r !== "learner";
