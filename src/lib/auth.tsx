import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { neon, backendConfigured } from "@/integrations/neon/client";

type User = { id: string; email?: string; name?: string; user_metadata?: Record<string, unknown> };
type PermissionRpcClient = {
  rpc<T>(name: string, args: Record<string, never>): Promise<{ data: T | null; error: { message: string } | null }>;
};
type Ctx = { user: User | null; roles: string[]; permissions: string[]; pret: boolean; forcePasswordChange: boolean; clearUser: () => void };
const C = createContext<Ctx>({ user: null, roles: [], permissions: [], pret: false, forcePasswordChange: false, clearUser: () => undefined });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Ctx>({ user: null, roles: [], permissions: [], pret: false, forcePasswordChange: false });
  const authRevision = useRef(0);
  const clearUser = () => {
    authRevision.current += 1;
    setS({ user: null, roles: [], permissions: [], pret: true, forcePasswordChange: false });
  };
  useEffect(() => {
    let active = true;
    if (!backendConfigured) {
      setS({ user: null, roles: [], permissions: [], pret: true, forcePasswordChange: false });
      return () => { active = false; };
    }
    const maj = async (user: User | null, revision: number) => {
      try {
        const [roleResult, permissionResult] = user ? await Promise.allSettled([
          neon.from("user_roles").select("role,force_password_change").eq("user_id", user.id),
          (neon as unknown as PermissionRpcClient).rpc<string[]>("mes_permissions", {}),
        ]) : [];
        if (!active || revision !== authRevision.current) return;
        const roleData = roleResult && roleResult.status === "fulfilled" && !roleResult.value.error
          ? roleResult.value.data ?? [] : [];
        const permissionData = permissionResult && permissionResult.status === "fulfilled" && !permissionResult.value.error && Array.isArray(permissionResult.value.data)
          ? permissionResult.value.data : [];
        setS({
          user,
          roles: roleData.map((r) => String(r.role)),
          permissions: permissionData.map((p: string) => String(p)),
          forcePasswordChange: !(roleData.some((r) => String(r.role) === "super_admin")) && roleData.some((r) => Boolean(r.force_password_change)),
          pret: true,
        });
      } catch {
        // Une panne de lecture des rôles/autorisations ne doit jamais annuler
        // une session authentifiée. Les permissions restent temporairement vides.
        if (active && revision === authRevision.current) {
          setS({ user, roles: [], permissions: [], pret: true, forcePasswordChange: false });
        }
      }
    };
    const { data } = neon.auth.onAuthStateChange((_event, session) => {
      const nextUser = (session?.user as User | undefined) ?? null;
      const revision = ++authRevision.current;
      // Publish identity immediately while protected routes wait for role hydration.
      setS((previous) => ({ ...previous, user: nextUser, pret: false }));
      queueMicrotask(() => void maj(nextUser, revision));
    });
    const initialRevision = authRevision.current;
    void neon.auth.getSession()
      .then(({ data }) => { if (initialRevision === authRevision.current) void maj((data.session?.user as User | undefined) ?? null, initialRevision); })
      .catch(() => { if (active && initialRevision === authRevision.current) setS({ user: null, roles: [], permissions: [], pret: true, forcePasswordChange: false }); });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  return <C.Provider value={{ ...s, clearUser }}>{children}</C.Provider>;
}

export const useAuth = () => {
  const c = useContext(C);
  const estAdmin = c.roles.includes("super_admin") || (c.roles.includes("admin") && c.permissions.length > 0);
  // Le rôle bureau autorise l'entrée dans son espace ; les pages sensibles
  // restent filtrées individuellement par hasPermission().
  const estBureau = estAdmin || c.roles.includes("bureau");
  return { ...c, estBureau, estAdmin, hasPermission: (permission: string) => c.roles.includes("super_admin") || c.permissions.includes(permission) };
};

export function Protege({ children, bureau = false, membre = false, permission }: { children: ReactNode; bureau?: boolean; membre?: boolean; permission?: string }) {
  const { user, pret, estBureau, forcePasswordChange, hasPermission } = useAuth();
  const loc = useLocation();
  if (!backendConfigured) return <p className="p-10 text-center text-destructive">Service d’authentification indisponible. Réessayez ultérieurement.</p>;
  if (!pret) return <p className="p-10 text-center text-muted-foreground">Chargement…</p>;
  if (!user) return <Navigate to={(bureau ? "/be/login" : "/login") + "?suite=" + encodeURIComponent(loc.pathname)} replace />;
  if (forcePasswordChange && loc.pathname !== "/reset") return <Navigate to="/reset" replace />;
  if (bureau && !estBureau) return <Navigate to="/be/login" replace />;
  if (membre && estBureau) return <Navigate to="/be" replace />;
  if (permission && !hasPermission(permission)) return <p className="p-10 text-center text-destructive">Accès non autorisé pour votre rôle.</p>;
  return <>{children}</>;
}
