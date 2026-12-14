import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { neon, backendConfigured } from "@/integrations/neon/client";

type User = { id: string; email?: string; name?: string; user_metadata?: Record<string, unknown> };
type Ctx = { user: User | null; roles: string[]; pret: boolean };
const C = createContext<Ctx>({ user: null, roles: [], pret: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Ctx>({ user: null, roles: [], pret: false });
  useEffect(() => {
    let active = true;
    if (!backendConfigured) {
      setS({ user: null, roles: [], pret: true });
      return () => { active = false; };
    }
    const maj = async (user: User | null) => {
      const result = user
        ? await neon.from("user_roles").select("role").eq("user_id", user.id)
        : { data: [], error: null };
      if (!active) return;
      setS({ user, roles: result.error ? [] : (result.data ?? []).map((r) => String(r.role)), pret: true });
    };
    const { data } = neon.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => void maj((session?.user as User | undefined) ?? null));
    });
    void neon.auth.getSession().then(({ data }) => maj((data.session?.user as User | undefined) ?? null)).catch(() => {
      if (active) setS({ user: null, roles: [], pret: true });
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  return <C.Provider value={s}>{children}</C.Provider>;
}

export const useAuth = () => {
  const c = useContext(C);
  const estAdmin = c.roles.includes("super_admin") || c.roles.includes("admin");
  return { ...c, estBureau: estAdmin || c.roles.includes("bureau"), estAdmin };
};

export function Protege({ children, bureau = false }: { children: ReactNode; bureau?: boolean }) {
  const { user, pret, estBureau } = useAuth();
  const loc = useLocation();
  if (!backendConfigured) return <p className="p-10 text-center text-destructive">Service d’authentification indisponible. Réessayez ultérieurement.</p>;
  if (!pret) return <p className="p-10 text-center text-muted-foreground">Chargement…</p>;
  if (!user) return <Navigate to={"/connexion?suite=" + encodeURIComponent(loc.pathname)} replace />;
  if (bureau && !estBureau) return <Navigate to="/espace" replace />;
  return <>{children}</>;
}
