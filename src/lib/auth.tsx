import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { supabase, backendConfigured } from "@/integrations/supabase/client";

type Ctx = { user: User | null; roles: string[]; pret: boolean };
const C = createContext<Ctx>({ user: null, roles: [], pret: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Ctx>({ user: null, roles: [], pret: false });
  useEffect(() => {
    if (!backendConfigured) {
      setS({ user: null, roles: [], pret: true });
      return;
    }
    let active = true;
    const maj = async (user: User | null) => {
      const roles = user
        ? ((await supabase.from("user_roles").select("role").eq("user_id", user.id)).data ?? []).map((r) => r.role)
        : [];
      if (active) setS({ user, roles, pret: true });
    };
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      queueMicrotask(() => void maj(session?.user ?? null));
    });
    void supabase.auth.getSession().then(({ data }) => maj(data.session?.user ?? null));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  return <C.Provider value={s}>{children}</C.Provider>;
}

export const useAuth = () => {
  const c = useContext(C);
  return { ...c, estBureau: c.roles.includes("admin") || c.roles.includes("bureau"), estAdmin: c.roles.includes("admin") };
};

export function Protege({ children, bureau = false }: { children: ReactNode; bureau?: boolean }) {
  const { user, pret, estBureau } = useAuth();
  const loc = useLocation();
  // Mode interface : les écrans restent consultables sans compte ni base connectée.
  // Les contrôles d'accès réels seront activés avec l'instance de production.
  if (!backendConfigured) return <>{children}</>;
  if (!pret) return <p className="p-10 text-center text-muted-foreground">Chargement…</p>;
  if (!user) return <Navigate to={`/connexion?suite=${encodeURIComponent(loc.pathname)}`} replace />;
  if (bureau && !estBureau) return <Navigate to="/espace" replace />;
  return <>{children}</>;
}
