"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/src/lib/api";

type User = { id: string; full_name: string; email: string; role: "admin" | "nakes" };
const AuthContext = createContext<{ user: User | null; loading: boolean; logout: () => Promise<void> }>({ user: null, loading: true, logout: async () => {} });
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    const clear = () => {
      sessionStorage.removeItem("suaka_token");
      sessionStorage.removeItem("suaka_user");
      if (active) { setUser(null); setLoading(false); router.replace("/"); }
    };
    window.addEventListener("suaka-session-expired", clear);
    if (!sessionStorage.getItem("suaka_token")) clear();
    else apiRequest("/auth/me", { cache: "no-store" })
      .then((result) => {
        if (!result?.success || !["admin", "nakes"].includes(result.user?.role)) throw new Error("Sesi tidak valid.");
        if (active) setUser(result.user);
      })
      .catch(clear)
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; window.removeEventListener("suaka-session-expired", clear); };
  }, [router]);

  async function logout() {
    try { await apiRequest("/auth/logout", { method: "POST" }); }
    finally {
      sessionStorage.removeItem("suaka_token");
      sessionStorage.removeItem("suaka_user");
      setUser(null);
      router.replace("/");
    }
  }
  return <AuthContext.Provider value={{ user, loading, logout }}>{children}</AuthContext.Provider>;
}
